/** Options for {@link snapToBeat}. */
export interface SnapOptions {
  /** 0 = leave `t` alone, 1 = land exactly on the beat. Values between move part of the way. Default 1. */
  strength?: number;
  /** Largest shift in seconds that is still snapped; a nearer-than-this beat wins, a farther one is ignored. Default Infinity. */
  maxShift?: number;
}

/**
 * Snaps time `t` (seconds) to the nearest beat of an ascending `grid` (seconds). Pure and deterministic: a tie between two beats goes
 * to the EARLIER beat, an empty grid returns `t`, and if the nearest beat is farther than `maxShift` the time is not changed.
 * `strength` blends: result = t + (beat - t) * strength.
 * @example snapToBeat(1.02, [0.5, 1, 1.5], {strength: 1, maxShift: 0.08}) // 1
 */
export const snapToBeat = (t: number, grid: readonly number[], {strength = 1, maxShift = Infinity}: SnapOptions = {}): number => {
  if (!grid.length || !Number.isFinite(t)) return t;
  // First index whose beat is >= t (grid.length when every beat is earlier).
  let lo = 0;
  let hi = grid.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (grid[mid] < t) lo = mid + 1;
    else hi = mid;
  }
  const prev = lo > 0 ? grid[lo - 1] : undefined;
  const next = lo < grid.length ? grid[lo] : undefined;
  const beat = prev === undefined ? (next as number) : next === undefined ? prev : t - prev <= next - t ? prev : next;
  const shift = beat - t;
  if (Math.abs(shift) > maxShift) return t;
  return t + shift * Math.min(1, Math.max(0, strength));
};

/**
 * Seconds to a whole frame number at `fps`, independent of the composition: round(t * fps) with a tiny epsilon so exact halves
 * such as 0.5 s at 30 fps never flip with floating point noise. Negative times give negative frames (callers clamp).
 * @example eventFrame(1.5, 60) // 90
 */
export const eventFrame = (t: number, fps: number): number => {
  if (!(fps > 0) || !Number.isFinite(fps)) throw new RangeError('fps must be a positive number');
  return Math.round(t * fps + 1e-9);
};
