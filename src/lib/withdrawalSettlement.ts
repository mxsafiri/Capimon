import "server-only";
import { db, migrate } from "./db";
import { record } from "./ledger";
import { b20Abi } from "./abis";
import { BY_SYMBOL } from "./assets";
import { publicClient } from "./chain";
import { receiptFor, treasuryAddress, treasuryWrite, type SendTracker } from "./treasury";

/**
 * Paying a customer's wallet once, and knowing afterwards whether it happened.
 *
 * A withdrawal used to be refunded whenever sending threw. But a send can throw
 * after the network has taken it: the request times out, or a second node says
 * the nonce is used, by this very payment. Refunding then pays twice, and
 * sending again does too.
 *
 * So the debit row carries the transaction's hash and nonce from before it is
 * sent. An unclear withdrawal stays debited, and `settleSentWithdrawals`
 * finishes it from the chain: confirmed if it landed, returned only once it is
 * certain it never can.
 *
 * `tracked` on the row marks one sent this way. Older rows had their hash saved
 * only at the end, so a missing hash on one of those proves nothing, and they
 * are left to the desk that was already told about them.
 */

/** Puts a debit back, exactly as it was taken. Safe to call twice: true the once it did. */
export async function giveBack(ref: string, reason: string): Promise<boolean> {
  const [d] = await db()<{ user_id: string; asset: string; amount: string; price: string | null }[]>`
    select user_id::text, asset, amount::text, metadata->>'returnPrice' as price
      from capx.ledger_entries where ref = ${ref}`;
  if (!d) return false;
  const r = await record([{
    userId: d.user_id, kind: "adjustment", asset: d.asset, amount: d.amount.replace(/^-/, ""),
    ref: `${ref}:refund`,
    /* Shares go back at what they cost, restoring the basis the debit removed. */
    metadata: { reason, ...(d.asset === "USDC" ? {} : { currency: "USD" }),
                ...(d.price ? { price: Number(d.price) } : {}) },
  }]);
  return !r.duplicate;
}

/** Marks it landed. True for whoever did so first, who is the one to say so. */
const confirm = async (ref: string) => (await db()`
  update capx.ledger_entries set metadata = metadata || ${db().json({ confirmed: true })}
   where ref = ${ref} and metadata->>'confirmed' is null returning id`).length > 0;

export type Payout = { state: "sent" | "reverted" | "unclear"; txHash: `0x${string}` };

/**
 * Transfers a token from the treasury against a debit already on the ledger.
 *
 * Throws only when nothing was sent, so a caller may refund on a throw.
 */
export async function payOut(p: {
  ref: string; token: `0x${string}`; to: `0x${string}`; raw: bigint;
}): Promise<Payout> {
  const sql = db();
  let sent: `0x${string}` | null = null;
  const tracker: SendTracker = {
    sent: async (hash, nonce) => {
      /* Refused if the sweep has already returned it. Both sides update this
         one row, so only one of them can win. */
      const [row] = await sql`
        update capx.ledger_entries set metadata = metadata || ${sql.json({ txHash: hash, nonce })}
         where ref = ${p.ref} and metadata->>'abandoned' is null returning id`;
      if (!row) throw new Error("This withdrawal took too long and was returned to the balance.");
      sent = hash;
    },
    reverted: (hash) => { if (sent === hash) sent = null; },
  };

  let txHash: `0x${string}`;
  try {
    txHash = await treasuryWrite({
      address: p.token, abi: b20Abi, functionName: "transfer", args: [p.to, p.raw], tracker,
    });
  } catch (e) {
    if (sent) return { state: "unclear", txHash: sent };
    throw e;
  }
  const receipt = await receiptFor(txHash);
  if (!receipt) return { state: "unclear", txHash };
  if (receipt.status !== "success") return { state: "reverted", txHash };
  await confirm(p.ref).catch(() => null);
  return { state: "sent", txHash };
}

type Row = { ref: string; user_id: string; asset: string; amount: string; destination: string;
             tx_hash: `0x${string}` | null; nonce: string | null; via: string | null; age_ms: string };

/** Longer than any request can run, for a debit with nothing sent against it. */
const NEVER_SENT_MS = 15 * 60_000;
const TELL_DESK_MS = 60 * 60_000;

/** Finishes every tracked withdrawal whose request did not. Run by the deposit cron. */
export async function settleSentWithdrawals(): Promise<{
  checked: number; confirmed: string[]; returned: string[]; waiting: string[];
}> {
  await migrate();
  const sql = db();
  const rows = await sql<Row[]>`
    select l.ref, l.user_id::text, l.asset, l.amount::text, l.metadata->>'destination' as destination,
           l.metadata->>'txHash' as tx_hash, l.metadata->>'nonce' as nonce, l.metadata->>'via' as via,
           (extract(epoch from (now() - l.created_at)) * 1000)::text as age_ms
      from capx.ledger_entries l
     where l.kind = 'withdrawal' and l.metadata->>'tracked' = 'true'
       and l.metadata->>'confirmed' is null
       and l.created_at < now() - interval '5 minutes'
       and not exists (select 1 from capx.ledger_entries r where r.ref = l.ref || ':refund')
     order by l.created_at
     limit 50`;
  const out = { checked: rows.length, confirmed: [] as string[], returned: [] as string[], waiting: [] as string[] };
  const treasury = treasuryAddress();
  if (!treasury) return out;

  for (const r of rows) {
    try {
      const giveUp = async (reason: string) => {
        /* Closed to the sender first. If it has moved on to another hash since
           this row was read, nothing matches and nothing is returned. */
        const [mine] = await sql`
          update capx.ledger_entries set metadata = metadata || ${sql.json({ abandoned: true })}
           where ref = ${r.ref} and metadata->>'txHash' is not distinct from ${r.tx_hash} returning id`;
        if (!mine) return;
        if (!(await giveBack(r.ref, reason))) return;
        out.returned.push(r.ref);
        await tell(r, false);
      };

      if (!r.tx_hash) {
        if (Number(r.age_ms) > NEVER_SENT_MS) await giveUp("the withdrawal was never sent");
        continue;
      }
      const hash = r.tx_hash;
      const look = () => publicClient.getTransactionReceipt({ hash }).catch((e: unknown) => {
        if ((e as { name?: string }).name === "TransactionReceiptNotFoundError") return null;
        throw e;
      });
      /*
       * Never on a timer. A payment missing for a day can still land, so what
       * proves it dead is another transaction using its nonce in a block that
       * can no longer be reorganised. The count is read before the receipt, so
       * a node that has seen past the nonce would also have the receipt.
       */
      const used = await publicClient.getTransactionCount({ address: treasury, blockTag: "safe" });
      const receipt = await look();
      if (receipt?.status === "success") {
        if (!(await confirm(r.ref))) continue;
        out.confirmed.push(r.ref);
        await tell(r, true);
      } else if (receipt) {
        await giveUp("the transfer reverted onchain");
      } else if (r.nonce !== null && used > Number(r.nonce) && !(await look())) {
        await giveUp("the transfer never reached the chain");
      } else {
        out.waiting.push(r.ref);
        if (Number(r.age_ms) > TELL_DESK_MS) await tellDesk(r);
      }
    } catch { out.waiting.push(r.ref); /* unreadable just now: next pass */ }
  }
  return out;
}

/** The customer, and the partner who asked, hear how it ended. */
async function tell(r: Row, sent: boolean) {
  const amount = Math.abs(Number(r.amount));
  const ticker = BY_SYMBOL[r.asset.toLowerCase()]?.ticker ?? r.asset;
  const pretty = `${amount.toLocaleString(undefined, { maximumFractionDigits: 8 })} ${ticker}`;
  const { notify } = await import("./notify");
  await notify({
    userId: r.user_id, kind: "withdrawal", ref: sent ? r.ref : `${r.ref}:refund`, asset: r.asset,
    title: sent ? `Sent ${pretty} to your wallet` : `${pretty} returned to your account`,
    body: sent ? `To ${r.destination.slice(0, 6)}…${r.destination.slice(-4)} on Base.`
      : "The withdrawal did not go through and nothing left your account.",
    url: "/activity",
  }).catch(() => {});

  const slug = r.via?.startsWith("partner:") ? r.via.slice(8) : null;
  if (!slug) return;
  const [p] = await db()<{ id: string; reference: string | null }[]>`
    select p.id::text, (select u.partner_ref from capx.users u
                         where u.id = ${r.user_id}::uuid and u.partner_id = p.id) as reference
      from capx.partners p where p.slug = ${slug}`.catch(() => []);
  if (!p) return;
  const { emit } = await import("./partners");
  await emit(p.id, sent ? "withdrawal.sent" : "withdrawal.returned", {
    user_id: r.user_id, reference: p.reference ?? r.user_id, asset: r.asset, amount,
    to_address: r.destination, tx_hash: sent ? r.tx_hash : null,
  }).catch(() => {});
}

/** Once, for one that has been open an hour. */
async function tellDesk(r: Row) {
  const sql = db();
  const [first] = await sql`
    update capx.ledger_entries set metadata = metadata || ${sql.json({ deskTold: true })}
     where ref = ${r.ref} and metadata->>'deskTold' is null returning id`;
  if (!first) return;
  const { sendMail } = await import("./mail");
  await sendMail({
    subject: "CAPX: a wallet withdrawal is still unconfirmed after an hour",
    text: `User ${r.user_id} withdrew ${Math.abs(Number(r.amount))} ${r.asset} to ${r.destination}.\n\n`
      + `It was sent as https://basescan.org/tx/${r.tx_hash} and Base has not included it.\n\n`
      + `Do not refund or resend it by hand: that would pay twice. CAPX settles it by itself, `
      + `returning the balance once another treasury transaction has used nonce ${r.nonce}. `
      + `Check that the treasury has ETH for gas, since nothing can be sent without it.`,
  }).catch(() => null);
}
