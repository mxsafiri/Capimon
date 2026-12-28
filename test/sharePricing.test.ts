import { test } from "node:test";
import assert from "node:assert/strict";
import { sharePrice, sharesToRaw, impactPct, withGasMargin } from "../src/lib/sharePricing";
import { claimsMatchChain } from "../src/lib/corporateActions";

/**
 * Two ways a perfectly good sell was refused on 28 December 2026.
 *
 * The figures are the real ones, read from Base that day.
 */

test("a split token's feed is converted to the price of one share", () => {
  assert.equal(sharePrice(667.0456, 8), 83.3807);
  assert.equal(sharePrice(46.045, 1), 46.045, "no corporate action, no change");
});

test("a price or multiplier that was not read is no price, not a wrong one", () => {
  assert.equal(sharePrice(0, 8), 0);
  assert.equal(sharePrice(667, 0), 0);
});

test("the SNDKc sell that was refused is within the guard once priced per share", () => {
  const shares = 0.005099, received = 0.414599, feed = 667.0456;
  assert.ok(impactPct(received, shares * feed)! < -87, "the old sum: 88% off");
  const fixed = impactPct(received, shares * sharePrice(feed, 8))!;
  assert.ok(Math.abs(fixed) < 5, `fee and spread only, got ${fixed}`);
});

test("the guard still sees a genuinely bad fill", () => {
  assert.ok(impactPct(0.2, 0.005099 * sharePrice(667.0456, 8))! < -15);
});

test("a missing price is reported, never read as no impact", () => {
  assert.equal(impactPct(1, 0), null);
  assert.equal(impactPct(1, NaN), null);
  assert.equal(impactPct(1, Infinity), null);
});

test("selling a whole position never asks for more than is held", () => {
  assert.equal(sharesToRaw(0.008471, 8, 8), 105887n, "the treasury held exactly 105887");
  assert.equal(sharesToRaw(0.539178, 1, 8), 53917800n);
  for (const m of [1, 1.0005003893019802, 1.00125056733618, 8]) {
    for (const s of [0.00000001, 0.005099, 0.699442, 12.34567891]) {
      assert.ok(Number(sharesToRaw(s, m, 8)) * m <= s * 1e8 + 1e-3, `${s} at ${m}`);
    }
  }
});

test("float noise does not cost a unit, and nothing sells as nothing", () => {
  assert.equal(sharesToRaw(0.1 + 0.2, 1, 8), 30000000n);
  assert.equal(sharesToRaw(0, 8, 8), 0n);
  assert.equal(sharesToRaw(1, 0, 8), 0n);
});

test("the gas margin covers what the reverted CRCLc swaps were short by", () => {
  // Limit sent, and the least that worked when replayed with a tip.
  assert.ok(withGasMargin(632060n) > 634372n);
  assert.ok(withGasMargin(571055n) > 573427n);
});

test("a split nobody has credited yet does not count as settled", () => {
  assert.equal(claimsMatchChain(null, 1), true);
  assert.equal(claimsMatchChain(8, 8), true);
  assert.equal(claimsMatchChain(1, 8), false);
  assert.equal(claimsMatchChain(null, 8), false);
  assert.equal(claimsMatchChain(8, 1), false, "a fall is for the desk");
  assert.equal(claimsMatchChain(1, 0), false);
});
