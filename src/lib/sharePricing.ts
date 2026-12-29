import { parseUnits } from "viem";

/**
 * Shares, tokens, and which of the two a number is about.
 *
 * A B20 token is not permanently one share. A dividend or a split raises the
 * token's multiplier, so after SanDisk's 8-for-1 one SNDKc stands for eight
 * shares. The Chainlink feed is total-return: it prices the *token*, with the
 * multiplier already inside. The ledger, every balance and every order count
 * *shares*.
 *
 * Multiplying a share count by the feed therefore applies the multiplier
 * twice. For a dividend that is a few hundredths of a percent and nobody
 * noticed; for SNDKc it was a factor of eight, which showed holders eight
 * times their value and made every sell look 88% below the mark.
 *
 * Pure, so the arithmetic can be tested without a chain.
 */

/** The price of one share, from a feed that prices one token. */
export function sharePrice(tokenPrice: number, multiplier: number): number {
  return tokenPrice > 0 && multiplier > 0 ? tokenPrice / multiplier : 0;
}

/**
 * Shares as raw token units, never more than the shares are worth.
 *
 * Truncated rather than rounded. Rounding to nearest can ask for one unit more
 * than is held, and a transfer that is short by one unit fails as completely
 * as one that is short by a thousand: selling 0.008471 SNDKc asked for 105888
 * units of a balance of 105887.
 */
export function sharesToRaw(shares: number, multiplier: number, decimals: number): bigint {
  if (!(shares > 0) || !(multiplier > 0)) return 0n;
  /* The share count has eight decimals of meaning in the ledger. Fixing it
     there first keeps 0.1 + 0.2 from truncating a whole unit away. */
  const WAD = 10n ** 18n;
  const scaled = parseUnits(shares.toFixed(decimals), decimals);
  return (scaled * WAD) / parseUnits(multiplier.toFixed(18), 18);
}

/** How far a fill sits from the mark, in percent. Null when there is no mark. */
export function impactPct(got: number, expected: number): number | null {
  if (!Number.isFinite(expected) || !(expected > 0) || !Number.isFinite(got)) return null;
  return ((got - expected) / expected) * 100;
}

/**
 * A gas limit with room in it.
 *
 * An estimate is the smallest limit that worked in a simulation, not a safe
 * one. Aerodrome's newer pools check the gas left mid-swap and revert with
 * "IG", and they need a little more when the transaction carries a tip — which
 * an estimate made without one does not see. CRCLc sells were sent 0.4% short
 * and reverted nine times out of nine.
 *
 * Unused gas is not charged, so the margin costs nothing when it is not needed.
 */
export function withGasMargin(estimate: bigint): bigint {
  return (estimate * 3n) / 2n;
}
