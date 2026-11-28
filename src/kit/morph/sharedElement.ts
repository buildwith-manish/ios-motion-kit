import {transitionProgress} from '../transitions/progress';
import type {Rect} from '../transitions/types';

/** Timing of a shared-element morph: spring response (s) or an ease curve. */
export interface SharedElementSpring {
  response?: number;
  curve?: 'spring' | 'ease';
}

export interface SharedElementInput {
  from: Rect;
  to: Rect;
  frame: number;
  /** Default 30. */
  fps?: number;
  /** Morph start, seconds. Default 0. */
  start?: number;
  /** Morph duration, seconds. Default 0.6. */
  duration?: number;
  spring?: SharedElementSpring;
}

export interface SharedElementState {
  /** 0..1, exactly 0 before start and exactly 1 from start + duration. */
  progress: number;
  /** Current box in canvas px (position, size, radius). */
  rect: Required<Rect>;
  /** Transform of the `from` box (origin 0 0) that lands on `rect`: translate + scale. Note scale distorts radius; use `rect` for crisp corners. */
  transform: string;
  tx: number;
  ty: number;
  sx: number;
  sy: number;
}

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * Shared-element morph between two rects as a pure function of `frame`.
 * @example sharedElement({from, to, frame, fps: 60, start: 1, duration: 0.7}).rect
 */
export const sharedElement = ({from, to, frame, fps = 30, start = 0, duration = 0.6, spring}: SharedElementInput): SharedElementState => {
  const progress = transitionProgress(frame, start, duration, fps, spring);
  const rect = {
    x: mix(from.x, to.x, progress),
    y: mix(from.y, to.y, progress),
    width: mix(from.width, to.width, progress),
    height: mix(from.height, to.height, progress),
    radius: mix(from.radius ?? 0, to.radius ?? 0, progress),
  };
  const tx = rect.x - from.x;
  const ty = rect.y - from.y;
  const sx = from.width > 0 ? rect.width / from.width : 1;
  const sy = from.height > 0 ? rect.height / from.height : 1;
  return {progress, rect, tx, ty, sx, sy, transform: `translate(${tx}px, ${ty}px) scale(${sx}, ${sy})`};
};
