import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { join } from "node:path";

/**
 * Shares moving in and out of custody around a split.
 *
 * The real deposit and withdrawal functions, with the database, the chain and
 * the ledger stood in for. SNDKc's 8-for-1 is the case: one token was one
 * share, then eight.
 */

const require = createRequire(import.meta.url);
const lib = (f: string) => join(import.meta.dirname, "../src/lib", f);
const stub = (f: string, exports: object) => {
  const id = require.resolve(lib(f));
  require.cache[id] = { id, filename: id, loaded: true, exports, children: [], paths: [] } as never;
};

const TREASURY = "0x1111111111111111111111111111111111111111";
const HOLDER = "0x2222222222222222222222222222222222222222";
const SNDK = "0xb200000000000000000000397293Cb8cda9a10c5";
const HASH = `0x${"ab".repeat(32)}`;
const pad = (a: string) => `0x${a.slice(2).padStart(64, "0")}`;
const TOKEN_UNITS = 100_000_000n; // one whole token

let multiplier = 8n;
let refusal: string | null = null;
let safe = true;
let held = 8;
let row: { status: string; qty: number } | null = null;
let entries: { amount: string; kind: string }[] = [];
let sent: bigint[] = [];

const sql = async (parts: TemplateStringsArray, ...v: unknown[]) => {
  const q = parts.join("?");
  if (q.includes("insert into capx.share_deposits")) { row = { status: "pending", qty: Number(v[2]) }; return [{ id: "d1" }]; }
  if (q.includes("set status = 'settled'")) {
    if (row?.status !== "pending") return [];
    row = { status: "settled", qty: Number(v[0]) };
    return [{ id: "d1", user_id: "u1", security: "SNDKc", qty: String(v[0]), tx_hash: HASH, from_address: HOLDER, partner_id: null }];
  }
  if (q.includes("where status = 'pending'")) return row?.status === "pending" ? [{ id: "d1", tx_hash: HASH }] : [];
  return [];
};

(sql as unknown as { json: unknown }).json = (v: unknown) => v;
stub("db.ts", { db: () => sql, migrate: async () => {}, dbConfigured: true });
stub("ledger.ts", {
  record: async (e: typeof entries) => { entries.push(...e); return { written: e.length, duplicate: false }; },
  balanceOf: async () => held,
});
stub("notify.ts", { notify: async () => {} });
stub("pnl.ts", { positionCosts: async () => new Map() });
stub("treasury.ts", {
  treasuryAddress: () => TREASURY,
  receiptFor: async () => ({ status: "success" }),
  treasuryWrite: async (a: { args: [string, bigint] }) => { sent.push(a.args[1]); return HASH; },
});
stub("stablecoinDeposits.ts", { finalityOf: async () => ({ safe, waitingFor: safe ? null : "Ethereum" }) });
/* Settling credits the holder, as the real distribution does. */
stub("corporateActions.ts", { corporateActionRefusal: async () => { if (!refusal && held === 1) held = 8; return refusal; } });
stub("chain.ts", { publicClient: {
  getTransactionReceipt: async () => ({ status: "success", from: HOLDER, blockNumber: 1n, logs: [{
    address: SNDK, data: `0x${TOKEN_UNITS.toString(16)}`,
    topics: ["0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef", pad(HOLDER), pad(TREASURY)] }] }),
  simulateContract: async () => ({}),
  readContract: async (a: { functionName: string; args?: [bigint] }) =>
    a.functionName === "decimals" ? 8
    : a.functionName === "toScaledBalance" ? a.args![0] * multiplier
    : a.args![0] / multiplier,
} });

const { creditShareTransfer, settleShareDeposits } = require(lib("shareDeposits.ts"));
const { withdrawSharesToWallet } = require(lib("walletWithdrawal.ts"));

beforeEach(() => { multiplier = 8n; refusal = null; safe = true; held = 8; row = null; entries = []; sent = []; });

test("a deposit is credited in today's shares", async () => {
  const r = await creditShareTransfer({ userId: "u1", txHash: HASH });
  assert.equal(r.state, "credited");
  assert.equal(r.qty, 8);
  assert.equal(Number(entries[0].amount), 8);
});

test("a split landing while a deposit waits is counted when it is credited", async () => {
  multiplier = 1n; safe = false;
  const r = await creditShareTransfer({ userId: "u1", txHash: HASH });
  assert.equal(r.state, "pending");
  assert.equal(r.qty, 1);
  multiplier = 8n; safe = true;
  assert.equal((await settleShareDeposits()).settled, 1);
  assert.equal(Number(entries[0].amount), 8, "the old count would have lost seven shares");
  assert.equal(row!.qty, 8, "and the row says what was credited");
});

test("a deposit waits while a split is unsettled, then is credited once", async () => {
  refusal = "still being applied";
  const r = await creditShareTransfer({ userId: "u1", txHash: HASH });
  assert.equal(r.state, "pending");
  assert.ok(r.waitingFor);
  assert.equal((await settleShareDeposits()).settled, 0);
  assert.equal(entries.length, 0);
  refusal = null;
  assert.equal((await settleShareDeposits()).settled, 1);
  assert.equal((await settleShareDeposits()).settled, 0);
  assert.equal(entries.length, 1);
});

const withdraw = (qty: number) => withdrawSharesToWallet({
  userId: "u1", security: "SNDKc", qty, to: "0x4dbd354925829b9248effc625c31fc9dc3820fb2", key: "k" });

test("a withdrawal is refused, with nothing debited, while a split is unsettled", async () => {
  refusal = "still being applied";
  const r = await withdraw(1);
  assert.equal(r.ok, false);
  assert.equal(r.code, "security_unavailable");
  assert.equal(entries.length, 0);
  assert.equal(sent.length, 0);
});

test("the split is settled before the balance is read, so the whole holding can leave", async () => {
  held = 1; // not yet credited; settling makes it 8
  const r = await withdraw(8);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(sent[0], TOKEN_UNITS, "one whole token, not an eighth of one");
});
