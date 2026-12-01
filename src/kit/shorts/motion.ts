/**
 * The motion helpers the real Shorts end card is animated with. Ported from PayRanked-video3 (branch
 * video-2-shorts, src/motion.ts), trimmed to the curves the card uses: glide (calm panels and morphs),
 * slam (the "#1" strike), snap (chips), and the frame-based tween()/ramp() wrappers.
 *
 * One spring preset on everything reads as "template"; each kind of move gets its own curve instead.
 * Every curve takes t in 0..1 and returns progress (it may leave 0..1 on the way, that is the
 * overshoot). They are pure functions of the frame, so they are safe for Remotion's parallel rendering.
 */

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** Cubic bezier easing, the same maths as CSS cubic-bezier() and After Effects' easy-ease handles. */
export const bezier = (x1: number, y1: number, x2: number, y2: number) => {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sy = (t: number) => ((ay * t + by) * t + cy) * t;
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    // Newton-Raphson, then bisection as a fallback for flat spots
    let t = x;
    for (let i = 0; i < 6; i++) {
      const err = sx(t) - x;
      if (Math.abs(err) < 1e-5) return sy(t);
      const d = dx(t);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    let lo = 0;
    let hi = 1;
    t = x;
    for (let i = 0; i < 24; i++) {
      const v = sx(t);
      if (Math.abs(v - x) < 1e-5) break;
      if (v < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return sy(t);
  };
};

/**
 * Spring-shaped curves with exact, readable controls: the size of the first overshoot (`os`, 0.12 = 12% past the
 * target) and how many times it swings before it is still (`cycles`). Different moves get different numbers, which is
 * what keeps the motion from looking like one preset.
 *
 * hit:  1 - e^(-dt) cos(wt)            starts at full speed (a strike), overshoots, rings out
 */
const hit = (os: number, cycles: number) => {
  const w = Math.PI * 2 * cycles;
  const d = (-Math.log(os) / Math.PI) * w;
  return (t: number) => (t >= 1 ? 1 : t <= 0 ? 0 : 1 - Math.exp(-d * t) * Math.cos(w * t));
};

/** Calm, long tail, no overshoot. */
export const glide = bezier(0.19, 1, 0.22, 1);

const slamCurve = hit(0.12, 1.5);
/** Fast in, overshoots about 12%, rings once and settles. For things that strike (rank numbers, the gap, stamps). */
export const slam = (t: number) => slamCurve(clamp01(t));

const snapCurve = hit(0.04, 1);
/** Short and crisp with a 4% overshoot. For chips, labels, bars. */
export const snap = (t: number) => snapCurve(clamp01(t));

export type Ease = (t: number) => number;

/**
 * Progress of a move that starts at `start` and lasts `dur` frames, through `ease`.
 * Returns 0 before the start and whatever the curve ends on (1) after it.
 */
export const tween = (frame: number, start: number, dur: number, ease: Ease = glide) => ease(clamp01((frame - start) / dur));

/** Linear range map with clamping, then an optional ease. Handy for fades and fly-ins. */
export const ramp = (frame: number, from: number, to: number, ease: Ease = (t) => t) => ease(clamp01((frame - from) / (to - from)));
