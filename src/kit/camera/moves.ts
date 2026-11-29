import {iosSpring, SPRING} from '../motion';
import type {CameraKeyframe} from './types';

/** The named camera moves a scene can select with `cameraMove` (JSON `camera`). */
export const CAMERA_MOVES = ['slowPush', 'parallaxDrift', 'rackFocus'] as const;
export type CameraMoveName = (typeof CAMERA_MOVES)[number];
export type CameraTier = 'normal' | 'calm';

export const isCameraMove = (v: unknown): v is CameraMoveName => typeof v === 'string' && (CAMERA_MOVES as readonly string[]).includes(v);

/** Amplitude factor of the calm tier: every move travels, zooms and blurs half as much. */
export const CALM_FACTOR = 0.5;

/** Everything a scene needs to draw one camera move. */
export interface CameraMovePlan {
  /** Rig keyframes in absolute seconds (scene start .. scene end). */
  keyframes: CameraKeyframe[];
  /** Whether the content layer and the atmosphere layer separate (DepthLayers parallax). */
  parallax: boolean;
  /** Focus-pull settings: `maxBlur` px on the out-of-focus plane. 0 = no rack focus. */
  maxBlur: number;
  /** Spring response of the focus pull, seconds. */
  response: number;
}

/**
 * Keyframes and settings for a named move over `[start, end]` seconds on a canvas of `width` px. Pure.
 * - `slowPush`: zoom 1 -> 1.06 over the scene (iOS ease). Calm: 1.03.
 * - `parallaxDrift`: a slow sideways drift (+-1.2% of the width) at a constant 1.04 zoom so the edges never show, with
 *   the atmosphere and the content separating in depth. Calm: half the drift, 1.02 zoom.
 * - `rackFocus`: the content starts soft (6 px) and a spring pulls focus onto it while the atmosphere softens, over a
 *   1.02 push. Calm: 3 px.
 * @example cameraMovePlan('slowPush', 4, 8, 1920).keyframes // [{t: 4}, {t: 8, scale: 1.06, ease: 'ios'}]
 */
export const cameraMovePlan = (move: CameraMoveName, start: number, end: number, width: number, tier: CameraTier = 'normal'): CameraMovePlan => {
  const k = tier === 'calm' ? CALM_FACTOR : 1;
  switch (move) {
    case 'slowPush':
      return {keyframes: [{t: start}, {t: end, scale: 1 + 0.06 * k, ease: 'ios'}], parallax: false, maxBlur: 0, response: SPRING.GENTLE};
    case 'parallaxDrift': {
      const scale = 1 + 0.04 * k;
      const x = width * 0.012 * k;
      return {keyframes: [{t: start, x: -x, scale}, {t: end, x, scale, ease: 'ios'}], parallax: true, maxBlur: 0, response: SPRING.GENTLE};
    }
    case 'rackFocus':
      return {keyframes: [{t: start}, {t: end, scale: 1 + 0.02 * k, ease: 'ios'}], parallax: false, maxBlur: 6 * k, response: SPRING.GENTLE};
  }
};

/**
 * Blur in px of the content (near) and the atmosphere (far) plane at `seconds` after the scene start, for a rack
 * focus: near starts at `maxBlur` and settles to 0 on a spring; far goes the other way up to 0.6 x `maxBlur`. Pure.
 * @example rackFocusBlur(0, 6, 0.7) // {near: 6, far: 0}
 */
export const rackFocusBlur = (seconds: number, maxBlur: number, response: number = SPRING.GENTLE): {near: number; far: number} => {
  if (maxBlur <= 0) return {near: 0, far: 0};
  const s = seconds <= 0 ? 0 : Math.min(1, Math.max(0, iosSpring(seconds, response)));
  return {near: maxBlur * (1 - s), far: maxBlur * 0.6 * s};
};
