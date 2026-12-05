import {sampleSpring, springWithVelocity} from '../motion/choreo';
import {SPRING} from '../motion/ios';
import type {Rect} from '../transitions/types';

export interface NumberToBarOptions {
  fromRect: Rect;
  toRect: Rect;
  /** Spring response in seconds. The motion window is three response lengths. Default 0.5. */
  response?: number;
  bounce?: number;
  /** Initial velocity of the normalized rect progress, in progress units per second. */
  initialVelocity?: number;
}

export interface NumberToBarState {
  rect: Rect;
  numberOpacity: number;
  numberScale: number;
  barOpacity: number;
  radius: number;
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
const mix = (a: number, b: number, p: number): number => a + (b - a) * p;

const assertRect = (name: string, rect: Rect): void => {
  if (![rect.x, rect.y, rect.width, rect.height, rect.radius ?? 0].every(Number.isFinite) || rect.width < 0 || rect.height < 0) {
    throw new RangeError(`numberToBarState: ${name} must have finite coordinates and non-negative size`);
  }
};

/** Window length chosen from the spring response; default = 1.5 seconds. */
export const numberToBarDuration = (response: number = SPRING.SMOOTH): number => {
  if (!Number.isFinite(response) || response <= 0) throw new RangeError('numberToBarDuration: response must be > 0');
  return response * 3;
};

const progressAt = (time: number, start: number, duration: number, motion: ReturnType<typeof springWithVelocity>): number => {
  if (time <= start) return 0;
  if (time >= start + duration) return 1;
  return sampleSpring(motion, time).value;
};

const normalizedSpringProgress = (
  time: number,
  start: number,
  duration: number,
  motion: ReturnType<typeof springWithVelocity>,
): number => {
  if (time <= start) return 0;
  if (time >= start + duration) return 1;
  const endValue = sampleSpring(motion, start + duration).value;
  if (Math.abs(endValue) < 1e-9) return 1;
  return clamp01(sampleSpring(motion, time).value / endValue);
};

/**
 * A number's box travels into a bar segment on a spring. `initialVelocity` lets a retargeted move start with the
 * previous normalized-progress velocity; all times are seconds.
 */
export const numberToBarState = (t: number, start: number, options: NumberToBarOptions): NumberToBarState => {
  const {fromRect, toRect, response = SPRING.SMOOTH, bounce = 0, initialVelocity = 0} = options;
  if (!Number.isFinite(t) || !Number.isFinite(start)) throw new RangeError('numberToBarState: t and start must be finite seconds');
  assertRect('fromRect', fromRect);
  assertRect('toRect', toRect);
  const duration = numberToBarDuration(response);
  const fadeDuration = duration * 0.4;
  const moveMotion = springWithVelocity(initialVelocity, {start, from: 0, to: 1, response, bounce});
  const fillMotion = springWithVelocity(0, {start, from: 0, to: 1, response, bounce: 0});
  const fadeMotion = springWithVelocity(0, {start, from: 0, to: 1, response: Math.min(response, fadeDuration * 0.8), bounce: 0});
  if (t <= start) return {rect: {...fromRect}, numberOpacity: 1, numberScale: 1, barOpacity: 0, radius: fromRect.radius ?? 0};
  if (t >= start + duration) return {rect: {...toRect}, numberOpacity: 0, numberScale: 0.84, barOpacity: 1, radius: toRect.radius ?? 0};

  const p = progressAt(t, start, duration, moveMotion);
  const fade = normalizedSpringProgress(t, start, fadeDuration, fadeMotion);
  const fill = normalizedSpringProgress(t, start, duration, fillMotion);
  const radius = mix(fromRect.radius ?? 0, toRect.radius ?? 0, p);
  const rect: Rect = {
    x: mix(fromRect.x, toRect.x, p),
    y: mix(fromRect.y, toRect.y, p),
    width: mix(fromRect.width, toRect.width, p),
    height: mix(fromRect.height, toRect.height, p),
    ...(fromRect.radius !== undefined || toRect.radius !== undefined ? {radius} : {}),
  };
  return {rect, numberOpacity: 1 - fade, numberScale: 1 - 0.16 * fade, barOpacity: fill, radius};
};
