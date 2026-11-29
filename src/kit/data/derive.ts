// Derived figures as pure functions. Rounding is always explicit: `decimals` is a required argument (no default), half away from zero.
// A figure that cannot be computed (zero base, empty list, non-finite input) is `null`, never Infinity/NaN, so a scene can fail loudly.
export type RankTies = 'min' | 'dense' | 'max';
export type RankOrder = 'desc' | 'asc';

const assertDecimals = (d: number): void => {
  if (!Number.isInteger(d) || d < 0 || d > 10) throw new Error(`decimals must be an integer 0..10, got ${String(d)}`);
};

/** Round half away from zero to `decimals` places (1.005 -> 1.01 at 2, -2.5 -> -3 at 0). Never returns -0. */
export const roundTo = (x: number, decimals: number): number => {
  assertDecimals(decimals);
  if (!Number.isFinite(x)) return x;
  const f = 10 ** decimals;
  const v = Number((Math.abs(x) * f).toPrecision(15));
  return (Math.sign(x) * Math.round(v)) / f + 0;
};

/** Decimal places a number is written with (1.25 -> 2, 98 -> 0, 1e-7 -> 7). */
export const decimalsOf = (x: number): number => {
  if (!Number.isFinite(x)) return 0;
  const s = String(x);
  const e = /e-(\d+)$/.exec(s);
  const frac = (/\.(\d+)/.exec(s)?.[1] ?? '').replace(/e.*/, '').length;
  return e ? frac + Number(e[1]) : frac;
};

const finite = (xs: readonly number[]): boolean => xs.every((v) => Number.isFinite(v));

/** a - b, rounded. */
export const difference = (a: number, b: number, decimals: number): number | null =>
  Number.isFinite(a) && Number.isFinite(b) ? roundTo(a - b, decimals) : null;

/** (to - from) / |from| x 100, rounded; null when `from` is 0 (no base to change from). */
export const percentChange = (from: number, to: number, decimals: number): number | null =>
  Number.isFinite(from) && Number.isFinite(to) && from !== 0 ? roundTo(((to - from) / Math.abs(from)) * 100, decimals) : null;

/** Sum, rounded once at the end; null for an empty list or any non-finite value. */
export const total = (values: readonly number[], decimals: number): number | null =>
  values.length > 0 && finite(values) ? roundTo(values.reduce((a, b) => a + b, 0), decimals) : null;

/** part / whole x 100, rounded; null when `whole` is 0. */
export const share = (part: number, whole: number, decimals: number): number | null =>
  Number.isFinite(part) && Number.isFinite(whole) && whole !== 0 ? roundTo((part / whole) * 100, decimals) : null;

/**
 * 1-based rank of `value` among `values` (descending by default). Ties: 'min' = competition (1,1,3), 'dense' (1,1,2), 'max' (2,2,3).
 * null when `value` is not in the list or anything is non-finite.
 */
export const rankOf = (value: number, values: readonly number[], order: RankOrder = 'desc', ties: RankTies = 'min'): number | null => {
  if (!Number.isFinite(value) || !finite(values) || !values.includes(value)) return null;
  const better = values.filter((v) => (order === 'desc' ? v > value : v < value));
  if (ties === 'dense') return new Set(better).size + 1;
  if (ties === 'max') return better.length + values.filter((v) => v === value).length;
  return better.length + 1;
};

/** Shares of the whole in percent that add up to exactly 100 at `decimals` (largest remainder). null when the total is 0 or any value is negative or non-finite. */
export const roundedShares = (values: readonly number[], decimals: number): number[] | null => {
  assertDecimals(decimals);
  const sum = values.reduce((a, b) => a + b, 0);
  if (!values.length || !finite(values) || values.some((v) => v < 0) || sum === 0) return null;
  const f = 10 ** decimals;
  const raw = values.map((v) => Number(((v / sum) * 100 * f).toPrecision(15)));
  const base = raw.map(Math.floor);
  let left = Math.round(100 * f) - base.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({i, r: r - base[i]})).sort((a, b) => b.r - a.r || a.i - b.i);
  for (const {i} of order) { if (left <= 0) break; base[i] += 1; left -= 1; }
  return base.map((v) => v / f + 0);
};
