import type {MotionPersonality, MotionTokens} from '../tokens/types';

/** Multipliers per personality (normal = the kit's default tokens, unchanged). Lower spring response = stiffer. */
export const MOTION_SCALE: Record<MotionPersonality, {spring: number; stagger: number; duration: number}> = {
  calm: {spring: 1.25, stagger: 1.3, duration: 1.25},
  normal: {spring: 1, stagger: 1, duration: 1},
  punchy: {spring: 0.8, stagger: 0.75, duration: 0.8},
};

const r = (n: number): number => Math.round(n * 1000) / 1000;
const scaleAll = <T extends Record<string, number>>(o: T, k: number): T => Object.fromEntries(Object.entries(o).map(([key, v]) => [key, r(v * k)])) as T;

/** Motion tokens for a personality. `normal` returns the base unchanged (same reference). Pure. */
export const motionFor = (base: MotionTokens, personality: MotionPersonality): MotionTokens => {
  if (personality === 'normal') return base;
  const s = MOTION_SCALE[personality];
  return {...base, spring: scaleAll(base.spring, s.spring), stagger: scaleAll(base.stagger, s.stagger), duration: scaleAll(base.duration, s.duration)};
};
