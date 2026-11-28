/** Pure helpers for Hero3D (no three, no DOM): orbit camera, bar heights, renderer choice. Seconds-free: frame + fps in, numbers out. */
export type HeroObject = 'card' | 'coin' | 'barStack';
export interface OrbitOpts {
  /** Distance from the target (world units). */
  radius?: number;
  /** Camera height above the target. */
  height?: number;
  /** Centre azimuth in degrees (0 = straight on). */
  startDeg?: number;
  /** Half-sweep of the orbit in degrees. */
  sweepDeg?: number;
  /** Seconds for one full back-and-forth. */
  periodSeconds?: number;
}
export interface OrbitPose {position: [number, number, number]; azimuthDeg: number}
const r6 = (x: number) => Math.round(x * 1e6) / 1e6;

/** Slow orbit camera position at `frame`: a pure function of frame and fps (no clock, no randomness). */
export const orbitAt = (frame: number, fps: number, opts: OrbitOpts = {}): OrbitPose => {
  const {radius = 6.2, height = 1.1, startDeg = -14, sweepDeg = 22, periodSeconds = 18} = opts;
  const t = frame / fps;
  const azimuthDeg = startDeg + sweepDeg * Math.sin((2 * Math.PI * t) / periodSeconds);
  const a = (azimuthDeg * Math.PI) / 180;
  return {position: [r6(radius * Math.sin(a)), r6(height), r6(radius * Math.cos(a))], azimuthDeg: r6(azimuthDeg)};
};

/** World heights for bar data: scaled so the largest value is `maxH`, floored at `minH`; non-finite or negative values give `minH`. */
export const barHeights = (values: number[], maxH = 1.6, minH = 0.12): number[] => {
  const top = Math.max(0, ...values.map((v) => (Number.isFinite(v) ? v : 0)));
  return values.map((v) => (top > 0 && Number.isFinite(v) && v > 0 ? Math.max(minH, r6((v / top) * maxH)) : minH));
};

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** Ease-out cubic grow factor 0..1 for bar `i` at `frame` (staggered). */
export const barGrow = (frame: number, i: number, start = 0, stagger = 4, dur = 24): number =>
  1 - Math.pow(1 - clamp01((frame - start - i * stagger) / dur), 3);

/** Which renderer Hero3D uses: real three.js only when asked for AND WebGL exists; otherwise the CSS Tilt3D version (never blank). */
export const selectRenderer = (o: {real3d: boolean; webgl: boolean}): 'three' | 'css' => (o.real3d && o.webgl ? 'three' : 'css');
