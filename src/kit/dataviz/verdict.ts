/** Pure winner logic for A-vs-B. */
export interface Verdict {
  winner: 'a' | 'b' | 'tie';
  /** Absolute gap, always >= 0. */
  margin: number;
}

/** `better: 'higher'` (default) or 'lower' (costs). Gaps within `epsilon` are a tie. */
export const resolveVerdict = (a: number, b: number, better: 'higher' | 'lower' = 'higher', epsilon = 1e-9): Verdict => {
  if (!Number.isFinite(a) || !Number.isFinite(b)) throw new RangeError('verdict values must be finite');
  const margin = Math.abs(a - b);
  if (margin <= epsilon) return {winner: 'tie', margin: 0};
  return {winner: (a > b) === (better === 'higher') ? 'a' : 'b', margin};
};
