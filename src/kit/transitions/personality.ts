import type {MotionPersonality} from '../tokens/types';
import {TRANSITION_KINDS, type MotionTier, type TransitionKind} from './types';

export const MOTION_TIERS: readonly MotionTier[] = ['normal', 'calm'];

/** Default transition per style-pack motion personality. 'normal' keeps the kit default, so old looks do not change. */
export const PERSONALITY_TRANSITION: Readonly<Record<MotionPersonality, TransitionKind>> = {
  calm: 'fadeThroughColor',
  normal: 'blurDissolve',
  punchy: 'slideParallax',
};

/**
 * Default transition for a personality (pack looks); `undefined` personality = the kit default `blurDissolve`.
 * @example defaultTransitionFor('punchy') // 'slideParallax'
 */
export const defaultTransitionFor = (personality: MotionPersonality | undefined): TransitionKind => PERSONALITY_TRANSITION[personality ?? 'normal'];

/** Default tier for a personality: only 'calm' packs start in the calm tier. */
export const defaultTierFor = (personality: MotionPersonality | undefined): MotionTier => (personality === 'calm' ? 'calm' : 'normal');

/**
 * Calm tier: transitions with large travel, zoom, wipe or 3D rotation are swapped for a gentler one. The rest (and the
 * new transitions, which shrink their own travel and blur) stay. Normal tier changes nothing.
 */
export const CALM_SUBSTITUTE: Readonly<Record<TransitionKind, TransitionKind>> = {
  push: 'slideParallax',
  blurDissolve: 'blurDissolve',
  sheet: 'blurDissolve',
  zoomThrough: 'blurDissolve',
  matchedGeometry: 'matchedGeometry',
  wipeMask: 'blurDissolve',
  fadeThroughColor: 'fadeThroughColor',
  cardFlip: 'fadeThroughColor',
  numberMorph: 'numberMorph',
  slideParallax: 'slideParallax',
};

/** The transition that is actually drawn for `kind` at `tier`. @example effectiveTransition('cardFlip', 'calm') // 'fadeThroughColor' */
export const effectiveTransition = (kind: TransitionKind, tier: MotionTier = 'normal'): TransitionKind => (tier === 'calm' ? CALM_SUBSTITUTE[kind] : kind);

export interface MotionOptionIssue {
  path: string;
  message: string;
}

const isObj = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * Pure check of the motion options of one scene (`transition` name or object, `cameraMove`/`camera` name, `motionTier`).
 * Unknown transition / camera names are reported by the project registry, so only the shape and the tier are checked here.
 * @example validateMotionOptions({motionTier: 'loud'}, 'scenes[0]') // [{path: 'scenes[0].motionTier', message: '...'}]
 */
export const validateMotionOptions = (scene: Record<string, unknown>, path: string): MotionOptionIssue[] => {
  const out: MotionOptionIssue[] = [];
  const t = scene.transition;
  if (t !== undefined && t !== false && typeof t !== 'string' && !isObj(t)) out.push({path: `${path}.transition`, message: `transition must be a name (${TRANSITION_KINDS.join(', ')}), an object, or false`});
  if (isObj(t) && t.kind !== undefined && (typeof t.kind !== 'string' || !(TRANSITION_KINDS as readonly string[]).includes(t.kind))) out.push({path: `${path}.transition.kind`, message: `unknown transition "${String(t.kind)}" (valid: ${TRANSITION_KINDS.join(', ')})`});
  if (scene.cameraMove !== undefined && typeof scene.cameraMove !== 'string') out.push({path: `${path}.cameraMove`, message: 'cameraMove must be a camera name (a string)'});
  const tier = scene.motionTier;
  if (tier !== undefined && !(MOTION_TIERS as readonly unknown[]).includes(tier)) out.push({path: `${path}.motionTier`, message: `unknown motion tier ${JSON.stringify(tier)} (valid: ${MOTION_TIERS.join(', ')})`});
  return out;
};
