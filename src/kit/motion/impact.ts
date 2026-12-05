import type {MotionTier} from '../transitions/types';

export interface ImpactOptions {
  /** Active time in seconds. Default 0.35. */
  duration?: number;
  /** Punch strength from 0 to 1. Default 1. */
  amplitude?: number;
  /** Maximum scale change. Hard capped at 0.015. Default 0.012. */
  scalePct?: number;
  /** Maximum translation in logical pixels. Hard capped at 3. Default 2. */
  shakePx?: number;
  /** Deterministic shake phase. Default 1. */
  seed?: number;
}

export interface ImpactState {
  scale: number;
  x: number;
  y: number;
}

const IDENTITY: ImpactState = {scale: 1, x: 0, y: 0};
const TAU = Math.PI * 2;

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
const bounded = (value: number | undefined, fallback: number, min: number, max: number): number =>
  value === undefined || !Number.isFinite(value) ? fallback : clamp(value, min, max);

const phaseForSeed = (seed: number | undefined): number => {
  const value = seed === undefined || !Number.isFinite(seed) ? 1 : Math.trunc(seed);
  const hash = Math.imul((value | 0) ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  return (hash / 0x1_0000_0000) * TAU;
};

/** Whether an impact is active under an explicit enable switch and the scene's motion tier. */
export const impactIsEnabled = (enabled = true, motionTier?: MotionTier): boolean => enabled && motionTier !== 'calm';

/**
 * A seconds-based, deterministic haptic punch. Its bounded damped oscillation is independent of render fps.
 * @example impactAt(1.05, 1, {seed: 4}) // scale / x / y for the punch 50 ms after its beat
 */
export const impactAt = (t: number, at: number, options: ImpactOptions = {}): ImpactState => {
  const {duration: requestedDuration = 0.35} = options;
  if (!Number.isFinite(t) || !Number.isFinite(at)) throw new RangeError('impactAt: t and at must be finite seconds');
  if (!Number.isFinite(requestedDuration) || requestedDuration <= 0) throw new RangeError('impactAt: duration must be a positive number of seconds');
  if (t < at || t > at + requestedDuration) return {...IDENTITY};

  const amplitude = bounded(options.amplitude, 1, 0, 1);
  const scalePct = bounded(options.scalePct, 0.012, 0, 0.015);
  const shakePx = bounded(options.shakePx, 2, 0, 3);
  const dt = t - at;
  const envelope = Math.exp(-5 * dt / requestedDuration);
  const period = requestedDuration / 3;
  const phase = phaseForSeed(options.seed);
  const angle = TAU * dt / period;
  const scaleDelta = clamp(scalePct * amplitude * envelope * Math.cos(angle), -0.015, 0.015);
  const x = clamp(shakePx * amplitude * envelope * Math.sin(angle + phase), -3, 3);
  const y = clamp(shakePx * amplitude * envelope * Math.sin(angle + phase + Math.PI / 2), -3, 3);
  return {scale: 1 + scaleDelta, x, y};
};
