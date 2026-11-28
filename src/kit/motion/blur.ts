import {DIRECTIONAL_BLUR_MIN_SPEED} from './ios';

/** A position in px, per render frame. A bare number is a 1-D (x) position. */
export type BlurPoint = number | {x?: number; y?: number};

/** Options for {@link blurFromVelocity}. */
export interface BlurFromVelocityOptions {
  /** Max blur travel in px (hard cap 20, keeps text legible). Default 14. */
  max?: number;
  /** Shutter 0..1 (0.5 = 180 degrees: blur = half the per-frame travel). Default 0.5. */
  shutter?: number;
  /** Speed (px/frame) at or below which nothing is drawn. Default 1. */
  minSpeed?: number;
}

/** Along-path blur vector (px) and its length. */
export interface BlurVector {
  dx: number;
  dy: number;
  length: number;
}

const xy = (p: BlurPoint): [number, number] => (typeof p === 'number' ? [p, 0] : [p.x ?? 0, p.y ?? 0]);

/**
 * Blur vector from two consecutive positions (px, previous and current render frame). Zero at or below `minSpeed`,
 * else `speed x shutter` along the path, clamped to `max` (<= 20). Pure; non-finite input gives zero.
 * @example blurFromVelocity({x: 0}, {x: 24}, {max: 14, shutter: 0.5}) // {dx: 12, dy: 0, length: 12}
 */
export const blurFromVelocity = (prev: BlurPoint, cur: BlurPoint, {max = 14, shutter = 0.5, minSpeed = DIRECTIONAL_BLUR_MIN_SPEED}: BlurFromVelocityOptions = {}): BlurVector => {
  const [px, py] = xy(prev);
  const [cx, cy] = xy(cur);
  const dx = cx - px;
  const dy = cy - py;
  const speed = Math.hypot(dx, dy);
  const cap = Math.min(20, max);
  if (![dx, dy, speed, shutter, cap, minSpeed].every(Number.isFinite) || speed <= Math.max(0, minSpeed) || shutter <= 0 || cap <= 0) return {dx: 0, dy: 0, length: 0};
  const length = Math.min(cap, speed * Math.min(1, shutter));
  return {dx: (dx / speed) * length, dy: (dy / speed) * length, length};
};
