import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { join } from "node:path";
import { custom, keccak256 } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

/**
 * Sending a swap when the network is being difficult.
 *
 * A CRCLc sale completed on 28 December 2026 and was recorded as failed,
 * because one node had not seen the receipt yet. The real `executeSell`, with
 * the chain and the router stood in for: whatever a node says, a trade is
 * written down before it is sent, sent once, and never called failed while it
 * might have happened.
 */

const key = generatePrivateKey();
process.env.TREASURY_PRIVATE_KEY = key;
const TREASURY = privateKeyToAccount(key).address;
const CRCL = "0xB20000000000000000000019f6E7C675b73C2e4D";
const USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const ROUTER = "0x6131B5fae19EA4f9D964eAc0408E4408b66337b5";
const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const pad = (a: string) => `0x${a.toLowerCase().slice(2).padStart(64, "0")}`;
const log = (token: string, from: string, to: string, v: bigint) =>
  ({ address: token, topics: [TRANSFER, pad(from), pad(to)], data: `0x${v.toString(16).padStart(64, "0")}` });

const require = createRequire(import.meta.url);
const lib = (f: string) => join(import.meta.dirname, "../src/lib", f);
const stub = (f: string, exports: object) => {
  const id = require.resolve(lib(f));
  require.cache[id] = { id, filename: id, loaded: true, exports, children: [], paths: [] } as never;
};

let events: string[] = [];
let sends: string[] = [];
let sendError: ((n: number) => string | null) = () => null;
let status: (n: number) => "success" | "reverted" = () => "success";
let lookupsUntilSeen = 0;
let accepted: (n: number) => boolean = () => true;
let eth = 10n ** 18n;

stub("chain.ts", {
  sendTransport: () => custom({ request: async ({ method, params }) => {
    assert.equal(method, "eth_sendRawTransaction");
    const raw = (params as [`0x${string}`])[0];
    sends.push(keccak256(raw));
    events.push("broadcast");
    const problem = sendError(sends.length);
    if (problem) throw new Error(problem);
    return keccak256(raw);
  } }, { retryCount: 0 }),
  publicClient: {
    estimateGas: async () => 600_000n,
    estimateContractGas: async () => 60_000n,
    getBalance: async () => eth,
    estimateFeesPerGas: async () => ({ maxFeePerGas: 10n, maxPriorityFeePerGas: 1n }),
    /* "latest" is only asked about a nonce the node says is used. */
    getTransactionCount: async ({ blockTag }: { blockTag: string }) =>
      blockTag === "latest" ? 10_000 : 7 + sends.length,
    readContract: async () => 2n ** 255n,
    getTransactionReceipt: async ({ hash }: { hash: string }) => {
      const n = sends.indexOf(hash) + 1;
      if (!n || !accepted(n) || lookupsUntilSeen-- > 0) throw new Error("could not be found");
      return { status: status(n), logs: [log(CRCL, TREASURY, ROUTER, 53917800n), log(USDC, ROUTER, TREASURY, 24141553n)] };
    },
  },
});
stub("aggregator.ts", {
  getRoute: async () => ({ routerAddress: ROUTER, venues: ["aero"], routeSummary: { amountOut: "24141553" } }),
  buildRoute: async () => ({ routerAddress: ROUTER, data: "0xe21fd0e9", transactionValue: "0" }),
});
stub("markets.ts", { getMarkets: async () => [{ symbol: "CRCLc", price: 46, multiplier: 1, decimals: 8 }] });

const { executeSell, treasuryWrite } = require(lib("treasury.ts"));
const { fillFrom, tradeEntries } = require(lib("tradeSettlement.ts"));

const tracker = {
  sent: async (h: string) => { events.push(`saved ${h}`); },
  reverted: () => { events.push("reverted"); },
};
const sell = () => executeSell("CRCLc", 0.539178, tracker);

beforeEach(() => {
  events = []; sends = []; sendError = () => null; status = () => "success";
  lookupsUntilSeen = 0; accepted = () => true; eth = 10n ** 18n;
});

test("the hash is saved before the trade is sent, and is the right one", async () => {
  const r = await sell();
  assert.equal(events[0], `saved ${sends[0]}`);
  assert.equal(events[1], "broadcast");
  assert.equal(r.txHash, sends[0]);
  assert.equal(r.usdc, 24.141553);
});

test("a receipt that is not found yet is waited for, not a failure", async () => {
  lookupsUntilSeen = 2;
  assert.equal((await sell()).usdc, 24.141553);
  assert.equal(sends.length, 1);
});

test("a send that times out but was accepted is not sent again", async () => {
  sendError = () => "The request took too long to respond.";
  assert.equal((await sell()).usdc, 24.141553);
  assert.equal(sends.length, 1, "a second send would sell the shares twice");
});

test("'already known' and a late 'nonce too low' are the same trade, not a new one", async () => {
  for (const said of ["already known", "nonce too low"]) {
    sends = []; sendError = () => said;
    assert.equal((await sell()).usdc, 24.141553);
    assert.equal(sends.length, 1, said);
  }
});

test("a nonce refused outright is sent once more with a fresh one", async () => {
  accepted = (n) => n > 1;
  sendError = (n) => n === 1 ? "nonce too low" : null;
  const r = await sell();
  assert.equal(sends.length, 2);
  assert.equal(r.txHash, sends[1]);
  assert.ok(events.includes("reverted"), "the first hash is let go of");
});

test("a real revert is retried, and each attempt is saved", async () => {
  status = (n) => n === 1 ? "reverted" : "success";
  const r = await sell();
  assert.equal(r.txHash, sends[1]);
  assert.equal(events.filter((e) => e.startsWith("saved")).length, 2);
});

/* A payment to a customer's wallet goes the same way. */
const pay = (t?: object) => treasuryWrite({ address: USDC, functionName: "transfer",
  abi: [{ type: "function", name: "transfer", stateMutability: "nonpayable", outputs: [],
    inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }] }],
  args: [ROUTER, 5_000000n], tracker: t });

test("a payment that times out after being accepted is not sent again", async () => {
  sendError = () => "The request took too long to respond.";
  accepted = () => false;
  assert.equal(await pay(tracker), sends[0], "the caller gets the hash to follow");
  assert.equal(sends.length, 1);
  assert.equal(events[0], `saved ${sends[0]}`);
});

test("a payment that already landed is not repeated on 'nonce too low'", async () => {
  sendError = () => "nonce too low"; lookupsUntilSeen = 2;
  assert.equal(await pay(tracker), sends[0]);
  assert.equal(sends.length, 1, "a second send would pay the wallet twice");
});

test("nothing is sent when the hash cannot be saved, or there is no gas money", async () => {
  await assert.rejects(pay({ ...tracker, sent: async () => { throw new Error("database is down"); } }), /database/);
  eth = 1n;
  await assert.rejects(pay(tracker), /insufficient funds/);
  assert.equal(sends.length, 0);
  assert.equal(events.length, 0);
});

const mined = { treasury: TREASURY, token: CRCL, decimals: 8, multiplier: 1, txHash: "0x1",
  logs: [log(CRCL, TREASURY, ROUTER, 53917800n), log(USDC, ROUTER, TREASURY, 24141553n)] };

test("the lost CRCLc sale settles from its receipt, fee and all", () => {
  const f = fillFrom({ ...mined, side: "sell", qty: 0.539178, usdc: 0 });
  assert.equal(f.usdc, 24.141553);
  assert.equal(f.fee, 0.619014, "the router paid exactly this to the fee address");
  const entries = tradeEntries({ orderId: "o", userId: "u", side: "sell", symbol: "CRCLc", tzsSpent: null }, f);
  assert.deepEqual(entries.map((e: { asset: string; amount: string; ref: string }) => [e.asset, e.amount, e.ref]),
    [["CRCLc", "-0.539178", "o:asset"], ["USDC", "24.141553", "o:cash"]]);
});

test("a transaction that is not this order's settles nothing", () => {
  assert.equal(fillFrom({ ...mined, side: "sell", qty: 0.5, usdc: 0 }), null, "another size");
  assert.equal(fillFrom({ ...mined, side: "buy", qty: 0, usdc: 24.141553 }), null, "a sale is not a buy");
  assert.equal(fillFrom({ ...mined, logs: [], side: "sell", qty: 0.539178, usdc: 0 }), null, "an approval");
});

test("a buy settles in shares, whether paid in dollars or shillings", () => {
  const f = fillFrom({ ...mined, multiplier: 8, side: "buy", qty: 0, usdc: 10,
    logs: [log(USDC, TREASURY, ROUTER, 10_000000n), log(CRCL, ROUTER, TREASURY, 1_00000000n)] });
  assert.equal(f.qty, 8);
  assert.equal(f.price, 1.25);
  const o = { orderId: "o", userId: "u", side: "buy", symbol: "CRCLc" };
  assert.equal(tradeEntries({ ...o, tzsSpent: null }, f)[0].amount, "-10");
  assert.deepEqual([tradeEntries({ ...o, tzsSpent: 26000 }, f)[0]].map((e) => [e.asset, e.amount]), [["TZS", "-26000"]]);
});
