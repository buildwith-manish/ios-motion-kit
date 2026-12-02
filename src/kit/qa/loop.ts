/** Pure loop checks: does a clip repeat with no seam? No React, no Node APIs. */

/**
 * Result of loopLengthCheck().
 * @example const r: LoopLengthReport = loopLengthCheck([2, 2.5, 24], 10, 60);
 */
export interface LoopLengthReport {
  /** True when the clip is a whole number of cycles of every period. */
  clean: boolean;
  frames: number;
  /** One row per period: how many cycles fit, and the frames left over after the last whole cycle. */
  periods: {seconds: number; cycles: number; remainderFrames: number; clean: boolean}[];
  /** Smallest frame count >= `frames` that is a whole number of cycles of every period, or null when a period is not a whole number of frames. */
  suggestedFrames: number | null;
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
const EPS = 1e-6;

/**
 * Is a clip of `durationSeconds` a whole number of cycles of every looping period (idleDrift, heartbeat, microEvent cadence,
 * shimmer `every`)? If not, says how far off each period is and the nearest longer length that does loop.
 * @param periodsSeconds the loop periods in play
 * @example loopLengthCheck([2, 2.5, 24], 10, 60).clean // false: 24 s does not fit into 10 s
 */
export const loopLengthCheck = (periodsSeconds: readonly number[], durationSeconds: number, fps: number): LoopLengthReport => {
  const frames = Math.round(durationSeconds * fps);
  const rows = periodsSeconds.map((seconds) => {
    const periodFrames = seconds * fps;
    const cycles = frames / periodFrames;
    const whole = Math.abs(cycles - Math.round(cycles)) < EPS && Math.round(cycles) >= 1;
    return {seconds, cycles, remainderFrames: frames - Math.floor(cycles + EPS) * periodFrames, clean: whole};
  });
  const ints = periodsSeconds.map((s) => s * fps);
  let suggestedFrames: number | null = null;
  if (ints.length && ints.every((n) => n > 0 && Math.abs(n - Math.round(n)) < EPS)) {
    const lcm = ints.map(Math.round).reduce((a, b) => (a / gcd(a, b)) * b, 1);
    suggestedFrames = Math.max(lcm, Math.ceil(frames / lcm) * lcm);
  }
  return {clean: rows.every((r) => r.clean), frames, periods: rows, suggestedFrames};
};

/**
 * Result of loopSeam().
 * @example const r: LoopSeam = loopSeam((f) => [Math.sin((2 * Math.PI * f) / 60)], 60);
 */
export interface LoopSeam {
  /** True when frame `frames` (the frame after the last) equals frame 0 within `tolerance`: playing 0..frames-1 on repeat has no seam. */
  clean: boolean;
  /** Largest absolute difference between frame `frames` and frame 0, over every value of the state vector. */
  seamError: number;
  /** Largest jump from the last frame to frame 0 (what the eye sees at the seam). */
  jump: number;
  /** Median largest per-frame change inside the clip: the jump is judged against it. */
  typicalStep: number;
}

const maxDiff = (a: readonly number[], b: readonly number[]): number => a.reduce((m, v, i) => Math.max(m, Math.abs(v - b[i])), 0);

/**
 * Does a clip loop cleanly, i.e. do its first and last frame meet like any two neighbouring frames? `sample(frame)` returns the
 * animation state at a frame as numbers (drift offsets, scales, pulse and shimmer values, ...). Samples frame 0, the last frame
 * and the frame after it: `clean` needs frame `frames` to equal frame 0.
 * @param frames clip length in frames
 * @param tolerance largest allowed difference (default 1e-6)
 * @example loopSeam((f) => [idleDriftAt(f / 60, 0), heartbeatAt(f / 60, 0)], 600).clean
 */
export const loopSeam = (sample: (frame: number) => readonly number[], frames: number, tolerance: number = 1e-6): LoopSeam => {
  const first = sample(0);
  const last = sample(frames - 1);
  const seamError = maxDiff(sample(frames), first);
  const steps: number[] = [];
  for (let f = 1; f < frames; f++) steps.push(maxDiff(sample(f), sample(f - 1)));
  steps.sort((a, b) => a - b);
  return {clean: seamError <= tolerance, seamError, jump: maxDiff(last, first), typicalStep: steps.length ? steps[Math.floor(steps.length / 2)] : 0};
};
