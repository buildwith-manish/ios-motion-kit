import {resolveEase} from '../camera';

export interface PinDropOptions {
  /** Duration of the fall in seconds. Default 0.48. */
  duration?: number;
  /** Spring response in seconds. Default 0.62 x duration. */
  response?: number;
  /** Underdamped spring amount, clamped to 0..0.3. Default 0.18. */
  bounce?: number;
}

export interface PinDropState {
  progress: number;
  /** Vertical offset from the ground point in px; negative means above it. */
  offsetY: number;
  shadowScale: number;
  shadowOpacity: number;
}

export const PIN_DROP_DURATION_SECONDS = 0.48;

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** Spring drop whose `at` time is the landing time. Uses seconds and a caller-supplied pixel distance. */
export const pinDropAt = (time: number, at: number, dropDistance: number, options: PinDropOptions = {}): PinDropState => {
  const {duration = PIN_DROP_DURATION_SECONDS, response = duration * 0.62, bounce = 0.18} = options;
  if (![time, at, dropDistance, duration, response, bounce].every(Number.isFinite)) {
    throw new RangeError('pinDropAt: time, distance and spring options must be finite');
  }
  if (dropDistance < 0 || duration <= 0 || response <= 0) {
    throw new RangeError('pinDropAt: distance must be non-negative and duration / response must be positive');
  }
  const boundedBounce = Math.min(0.3, Math.max(0, bounce));
  const start = at - duration;
  const progress = time <= start
    ? 0
    : time >= at
      ? 1
      : resolveEase('spring', duration, response, boundedBounce)((time - start) / duration);
  const shadowProgress = clamp01(progress);
  return {
    progress,
    offsetY: progress === 1 ? 0 : -dropDistance * (1 - progress),
    shadowScale: 0.2 + 0.8 * shadowProgress,
    shadowOpacity: 0.42 * shadowProgress,
  };
};
