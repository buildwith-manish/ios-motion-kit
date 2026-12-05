import {resolveEase} from '../camera';

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** Pre-flight dim level: held through the lead-in, then released on a spring as the flight starts. */
export const preflightDimAt = (time: number, start: number, flightStart: number, amount: number, fadeSeconds = 0.36): number => {
  if (![time, start, flightStart, amount, fadeSeconds].every(Number.isFinite)) {
    throw new RangeError('preflightDimAt: times, amount and fadeSeconds must be finite');
  }
  if (start > flightStart || amount < 0 || amount > 0.6 || fadeSeconds <= 0) {
    throw new RangeError('preflightDimAt: start must precede flightStart, amount must be 0..0.6 and fadeSeconds must be positive');
  }
  if (amount === 0 || time < start || time >= flightStart + fadeSeconds) return 0;
  if (time <= flightStart) return amount;
  const progress = resolveEase('spring', fadeSeconds)((time - flightStart) / fadeSeconds);
  return amount * (1 - clamp01(progress));
};
