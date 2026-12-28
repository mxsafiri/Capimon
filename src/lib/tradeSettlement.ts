import "server-only";
import { formatUnits, type Log } from "viem";
import { db, migrate } from "./db";
import { record, type Entry } from "./ledger";
import { ASSETS, BY_SYMBOL, USDC_BASE } from "./assets";
import { b20Abi } from "./abis";
import { publicClient } from "./chain";
import { sharesToRaw } from "./sharePricing";
import { buyFee, sellFee, transferred, treasuryAddress } from "./treasury";

/**
 * Finishing a US trade from what the chain says, not from what a request saw.
 *
 * On 28 December 2026 a customer sold 0.539178 CRCLc. The swap was mined and
 * the treasury was paid 24.141553 USDC, but the node asked for the receipt had
 * not caught up and answered "not found". That was recorded as a failed order
 * and the customer was told nothing had happened.
 *
 * "I could not see it" is not "it did not happen". So a trade's hash is saved
 * on the order before it is sent, an order whose outcome is unknown is marked
 * `uncertain` rather than `failed`, and this file settles it later from the
 * receipt. While it is unresolved, `balanceOf` holds what it would spend.
 */

export type Fill = { txHash: string; qty: number; usdc: number; price: number; fee: number };

export type OrderTerms = {
  orderId: string; userId: string; side: "buy" | "sell"; symbol: string;
  /** Shillings converted to pay for a buy. Null when it was paid in USDC. */
  tzsSpent: number | null;
};

/** The two customer entries a filled order writes. */
export function tradeEntries(o: OrderTerms, f: Fill): Entry[] {
  const base = { orderId: o.orderId, txHash: f.txHash };
  const leg = (asset: string, amount: number, suffix: string, extra: Record<string, unknown>): Entry => ({
    userId: o.userId, kind: o.side, asset, amount: amount.toString(),
    ref: `${o.orderId}:${suffix}`, metadata: { ...base, ...extra } });
  if (o.side === "buy") {
    return [
      o.tzsSpent !== null ? leg("TZS", -o.tzsSpent, "cash", { usdc: f.usdc }) : leg("USDC", -f.usdc, "cash", {}),
      leg(o.symbol, f.qty, "asset", { price: f.price }),
    ];
  }
  /* Price on both legs of a sell: cost basis is read from the share entry. */
  return [
    leg(o.symbol, -f.qty, "asset", { price: f.price }),
    leg("USDC", f.usdc, "cash", { price: f.price }),
  ];
}

/**
 * Writes a fill to the ledger and closes the order.
 *
 * Safe to run twice, and by two callers at once: the entries are keyed to the
 * order and land together or not at all.
 */
export async function settleFill(o: OrderTerms, f: Fill): Promise<void> {
  await record(tradeEntries(o, f));
  await db()`
    update capx.orders set status = 'settled', tx_hash = ${f.txHash}, price = ${f.price},
           qty = ${f.qty}, usdc_amount = ${f.usdc}, fee_usdc = ${f.fee},
           error = null, settled_at = now()
     where id = ${o.orderId}::uuid`;
  const ticker = BY_SYMBOL[o.symbol.toLowerCase()]?.ticker ?? o.symbol;
  const { notify } = await import("./notify");
  await notify({
    userId: o.userId, kind: "trade", ref: `order:${o.orderId}`, asset: o.symbol,
    title: `${o.side === "buy" ? "Bought" : "Sold"} ${f.qty.toFixed(6)} ${ticker}`,
    body: `${o.side === "buy" ? "Cost" : "Proceeds"} $${f.usdc.toFixed(2)} at $${f.price.toFixed(2)}.`,
  });
}

/**
 * What a mined swap did for an order, or null when it is not that order's swap.
 *
 * The hash is not taken on trust. A sell must have moved exactly the shares the
 * order names out of the treasury and brought dollars in, so an approval or
 * another customer's trade can never settle it.
 */
export function fillFrom(input: {
  logs: readonly Pick<Log, "address" | "topics" | "data">[];
  treasury: `0x${string}`; token: `0x${string}`; decimals: number; multiplier: number;
  side: "buy" | "sell"; txHash: string;
  /** Shares sold, on a sell. */
  qty: number;
  /** Dollars paid, on a buy. */
  usdc: number;
}): Fill | null {
  const move = (token: `0x${string}`, way: "in" | "out") =>
    transferred(input.logs, token, input.treasury, way);
  if (input.side === "sell") {
    const usdc = Number(formatUnits(move(USDC_BASE, "in"), 6));
    if (move(input.token, "out") !== sharesToRaw(input.qty, input.multiplier, input.decimals)) return null;
    if (!(usdc > 0)) return null;
    return { txHash: input.txHash, qty: input.qty, usdc, price: usdc / input.qty, fee: sellFee(usdc) };
  }
  const paid = Number(formatUnits(move(USDC_BASE, "out"), 6));
  const qty = Number(formatUnits(move(input.token, "in"), input.decimals)) * input.multiplier;
  if (!(qty > 0) || !(input.usdc > 0) || Math.abs(paid - input.usdc) > 0.000002) return null;
  return { txHash: input.txHash, qty, usdc: input.usdc, price: input.usdc / qty, fee: buyFee(input.usdc) };
}

/**
 * A live request gets this long before anything else touches its order.
 *
 * Longer than any request can run. One that is between attempts has a reverted
 * hash on its row, and calling that failed would refund shillings which the
 * next attempt is about to spend.
 */
const LIVE_REQUEST = "15 minutes";
/** Not on chain after this long, and it is never going to be. */
const DROPPED_MS = 6 * 3_600_000;

type Row = { id: string; user_id: string; partner_id: string | null; side: string; symbol: string;
             qty: string | null; usdc_amount: string | null; swap_tzs: string | null;
             swap_usdc: string | null; tx_hash: string; age_ms: string };

/**
 * Settles every trade that was sent and never resolved.
 *
 * Run by the deposit cron, and for one customer before their next order.
 *
 * The last clause is for sells recorded as failed by the old code, whose hash
 * survives only in the error text. It starts on the day of the incident and
 * covers sells alone: an older order may have been corrected by hand, and a
 * failed shilling buy was already given back as USDC.
 */
export async function settleSentTrades(userId?: string): Promise<{
  checked: number; settled: string[]; failed: string[]; needsDesk: string[];
}> {
  await migrate();
  const sql = db();
  const rows = await sql<Row[]>`
    select o.id::text, o.user_id::text, u.partner_id::text, o.side, o.symbol, o.qty::text,
           o.usdc_amount::text, o.swap_tzs::text, o.swap_usdc::text,
           coalesce(o.tx_hash, substring(o.error from 'hash "(0x[0-9a-f]{64})"')) as tx_hash,
           (extract(epoch from (now() - o.created_at)) * 1000)::text as age_ms
      from capx.orders o join capx.users u on u.id = o.user_id
     where o.symbol = any(${ASSETS.map((a) => a.symbol)})
       and (${userId ?? null}::uuid is null or o.user_id = ${userId ?? null}::uuid)
       and ((o.status = 'uncertain' and o.tx_hash is not null)
         or (o.status = 'pending' and o.tx_hash is not null
             and o.created_at < now() - ${LIVE_REQUEST}::interval)
         or (o.status = 'failed' and o.side = 'sell' and o.tx_hash is null
             and o.created_at >= '2026-12-28'
             and o.error like 'Transaction receipt with hash "0x%could not be found%'
             and not exists (select 1 from capx.ledger_entries l
                              where l.ref in (o.id::text || ':asset', o.id::text || ':cash'))))
     order by o.created_at
     limit 50`;

  const out = { checked: rows.length, settled: [] as string[], failed: [] as string[], needsDesk: [] as string[] };
  const treasury = treasuryAddress();
  if (!treasury) return out;

  for (const r of rows) {
    try {
      const asset = BY_SYMBOL[r.symbol.toLowerCase()];
      const hash = r.tx_hash as `0x${string}`;
      const receipt = await publicClient.getTransactionReceipt({ hash }).catch((e: unknown) => {
        /* Only a clear "not found" counts towards giving up on it. */
        if ((e as { name?: string }).name === "TransactionReceiptNotFoundError") return null;
        throw e;
      });
      const fail = async (why: string) => {
        await sql`update capx.orders set status = 'failed', error = ${why}
                   where id = ${r.id}::uuid and status <> 'settled'`;
        out.failed.push(r.id);
      };
      if (!receipt) {
        if (Number(r.age_ms) > DROPPED_MS) await fail(`Swap ${hash} never reached the chain.`);
        continue;
      }
      if (receipt.status !== "success") { await fail(`Swap ${hash} reverted on-chain.`); continue; }

      const [taken] = await sql<{ id: string }[]>`
        select id::text from capx.orders
         where lower(tx_hash) = ${hash.toLowerCase()} and id <> ${r.id}::uuid limit 1`;
      const [decimals, multiplier] = await Promise.all([
        publicClient.readContract({ address: asset.token, abi: b20Abi, functionName: "decimals" }),
        publicClient.readContract({ address: asset.token, abi: b20Abi, functionName: "multiplier" }),
      ]);
      const side = r.side === "sell" ? "sell" as const : "buy" as const;
      const fill = taken ? null : fillFrom({
        logs: receipt.logs, treasury, token: asset.token, decimals: Number(decimals),
        multiplier: Number(formatUnits(multiplier as bigint, 18)), side, txHash: hash,
        qty: Number(r.qty ?? 0), usdc: Number(r.swap_usdc ?? r.usdc_amount ?? 0),
      });
      if (!fill) {
        out.needsDesk.push(r.id);
        /* Said once. The mark on the row is what stops the next pass repeating it. */
        const [first] = await sql<{ id: string }[]>`
          update capx.orders set error = '[desk] ' || coalesce(error, '')
           where id = ${r.id}::uuid and coalesce(error, '') not like '[desk]%' returning id::text`;
        if (first) {
          const { sendMail } = await import("./mail");
          await sendMail({
            subject: `CAPX: order ${r.id} was mined but does not match its transaction`,
            text: `A ${r.side} of ${r.symbol} was sent as ${hash} and succeeded on Base, but what it moved `
              + `is not what the order asked for${taken ? `, and order ${taken.id} already claims it` : ""}. `
              + `Nothing has been credited. The customer's balance stays held until a person settles it.`,
          }).catch(() => {});
        }
        continue;
      }

      await settleFill({ orderId: r.id, userId: r.user_id, side, symbol: r.symbol,
        tzsSpent: r.swap_tzs === null ? null : Number(r.swap_tzs) }, fill);
      out.settled.push(r.id);
      if (r.partner_id) {
        const { emit } = await import("./partners");
        await emit(r.partner_id, "order.settled", { order_id: r.id, user_id: r.user_id,
          security: r.symbol, side, qty: fill.qty, price: fill.price }).catch(() => {});
      }
    } catch { /* unreadable just now: left as it is for the next pass */ }
  }
  return out;
}
