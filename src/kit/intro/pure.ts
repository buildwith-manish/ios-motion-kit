import {iosSpring} from '../motion';

/** Intro variants selectable from JSON (scene type `intro`). */
export const INTRO_VARIANTS = ['tile', 'bars', 'wordmark'] as const;
export type IntroVariant = (typeof INTRO_VARIANTS)[number];

export const INTRO_MIN_DURATION = 1.2;
export const INTRO_MAX_DURATION = 3.0;
export const INTRO_DEFAULT_DURATION = 2.4;
export const INTRO_DEFAULT_HIT_AT = 1.05;

/** Springs: enter 0.5-0.7 s with bounce <= 0.15, exit faster than any enter. */
export const INTRO_ENTER_RESPONSE = 0.6;
export const INTRO_ENTER_BOUNCE = 0.12;
export const INTRO_EXIT_RESPONSE = 0.3;
/** Seconds the wordmark mask takes after the hit, and the soft exit takes before `end`. */
export const INTRO_REVEAL_SECONDS = 0.45;
export const INTRO_EXIT_SECONDS = 0.3;
/** Frames between the three bars (4-frame stagger). */
export const INTRO_BAR_STAGGER_FRAMES = 4;
export const INTRO_BAR_COUNT = 3;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const clamp01 = (v: number): number => clamp(v, 0, 1);

export interface IntroTimelineInput {
  /** Seconds, clamped to 1.2-3.0. Default 2.4. */
  duration?: number;
  /** Second the hit lands. Clamped inside the build phase so the reveal and hold still fit before the exit. Default 1.05. */
  hitAt?: number;
}

/** Phase boundaries in seconds. build = 0 (start), hit = tile/bars settle and sting lands, reveal = wordmark starts, hold = reveal done, exitStart..end = soft exit. */
export interface IntroTimeline {
  build: number;
  hit: number;
  reveal: number;
  hold: number;
  exitStart: number;
  end: number;
}

/**
 * Timeline of the channel intro. Pure: no clock, no randomness; always build <= hit <= reveal <= hold <= exitStart <= end.
 * @example introTimeline({duration: 2.4, hitAt: 1.05}) // {build: 0, hit: 1.05, reveal: 1.1, hold: 1.55, exitStart: 2.1, end: 2.4}
 */
export const introTimeline = (input: IntroTimelineInput = {}): IntroTimeline => {
  const end = clamp(Number.isFinite(input.duration) ? (input.duration as number) : INTRO_DEFAULT_DURATION, INTRO_MIN_DURATION, INTRO_MAX_DURATION);
  const exitStart = end - INTRO_EXIT_SECONDS;
  const latestHit = Math.max(0.2, exitStart - 0.05 - INTRO_REVEAL_SECONDS);
  const hit = clamp(Number.isFinite(input.hitAt) ? (input.hitAt as number) : INTRO_DEFAULT_HIT_AT, 0.2, latestHit);
  const reveal = hit + 0.05;
  return {build: 0, hit, reveal, hold: Math.min(reveal + INTRO_REVEAL_SECONDS, exitStart), exitStart, end};
};

/** Which phase `time` (s) is in. */
export const introPhase = (time: number, tl: IntroTimeline): 'build' | 'reveal' | 'hold' | 'exit' | 'done' =>
  time >= tl.end ? 'done' : time >= tl.exitStart ? 'exit' : time >= tl.hold ? 'hold' : time >= tl.reveal ? 'reveal' : 'build';

const enter = (e: number): number => (e <= 0 ? 0 : iosSpring(e, INTRO_ENTER_RESPONSE, {bounce: INTRO_ENTER_BOUNCE}));

export interface IntroTilePose {
  /** 0.86 -> 1 (small overshoot from the spring, <= ~1.02). */
  scale: number;
  opacity: number;
}

/** Glass monogram tile: springs in so it has settled by the hit. */
export const introTilePose = (time: number, tl: IntroTimeline): IntroTilePose => {
  const p = enter((time - tl.build) / Math.max(tl.hit, 0.2) * 0.6);
  return {scale: 0.86 + 0.14 * p, opacity: clamp01(p * 1.6)};
};

/** Growth 0..1 of bar `index` (0..2): staggered by 4 frames at `fps`. */
export const introBarGrow = (time: number, index: number, fps: number): number => time - (index * INTRO_BAR_STAGGER_FRAMES) / fps <= 0 ? 0 : clamp01(iosSpring(time - (index * INTRO_BAR_STAGGER_FRAMES) / fps, 0.5));

/** Collapse 0..1 of the bars into the tile; starts 0.4 s before the hit and is exactly 1 at the hit. */
export const introBarCollapse = (time: number, tl: IntroTimeline): number => {
  const start = Math.max(0, tl.hit - 0.4);
  const e = time - start;
  if (e <= 0) return 0;
  if (time >= tl.hit) return 1;
  const r = 0.4 * 0.95;
  return clamp01(iosSpring(e, r) / iosSpring(tl.hit - start, r));
};

/** Wordmark mask progress 0..1 (mask rises on the hit). Exactly 0 before reveal and 1 from hold. */
export const introWordmarkReveal = (time: number, tl: IntroTimeline): number => {
  const e = time - tl.reveal;
  if (e <= 0) return 0;
  if (time >= tl.hold) return 1;
  const r = INTRO_REVEAL_SECONDS * 0.95;
  return clamp01(iosSpring(e, r) / iosSpring(tl.hold - tl.reveal, r));
};

export interface IntroExitPose {
  opacity: number;
  /** 1 -> 1.03 */
  scale: number;
  /** 0..1 */
  progress: number;
}

/** Soft exit: fade + scale 1.03 on a faster spring than the enter; exactly done at `end`. */
export const introExitPose = (time: number, tl: IntroTimeline): IntroExitPose => {
  const e = time - tl.exitStart;
  let p = 0;
  if (e > 0) p = time >= tl.end ? 1 : clamp01(iosSpring(e, INTRO_EXIT_RESPONSE) / iosSpring(tl.end - tl.exitStart, INTRO_EXIT_RESPONSE));
  return {opacity: 1 - p, scale: 1 + 0.03 * p, progress: p};
};

/** Validates an intro spec (scene JSON); messages are `intro: <path>: <problem>`. */
export const validateIntroSpec = (spec: {variant?: unknown; duration?: unknown; hitAt?: unknown}, path: string = 'intro'): string[] => {
  const errors: string[] = [];
  if (spec.variant !== undefined && !(INTRO_VARIANTS as readonly unknown[]).includes(spec.variant)) errors.push(`intro: ${path}.variant: "${String(spec.variant)}" is not one of ${INTRO_VARIANTS.join(', ')}`);
  if (spec.duration !== undefined && !(typeof spec.duration === 'number' && spec.duration >= INTRO_MIN_DURATION && spec.duration <= INTRO_MAX_DURATION)) errors.push(`intro: ${path}.duration: must be a number of seconds between ${INTRO_MIN_DURATION} and ${INTRO_MAX_DURATION}`);
  if (spec.hitAt !== undefined && !(typeof spec.hitAt === 'number' && spec.hitAt > 0)) errors.push(`intro: ${path}.hitAt: must be a positive number of seconds`);
  return errors;
};
