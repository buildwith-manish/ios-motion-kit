import {clamp01, lerp} from './math';
import type {Direction, EffectContext, LayerState, TransitionFn} from './types';

/** Same cap as MAX_LAYER_BLUR in effects.ts (kept local: effects.ts imports this file). */
const BLUR_CAP = 20;
const REST: LayerState = {opacity: 1, tx: 0, ty: 0, scale: 1, blur: 0, dim: 0, radius: 0, shadow: 0};
const layer = (over: Partial<LayerState>): LayerState => ({...REST, ...over, blur: Math.min(BLUR_CAP, over.blur ?? 0)});
const vec = (d: Direction): [number, number] => (d === 'left' ? [-1, 0] : d === 'right' ? [1, 0] : d === 'up' ? [0, -1] : [0, 1]);
const extent = (d: Direction, c: EffectContext): number => (d === 'left' || d === 'right' ? c.width : c.height);
const calm = (c: EffectContext): boolean => c.tier === 'calm';

/** Theme colour the fadeThroughColor wash uses. `deep` is the canvas backdrop (a dip to the background). */
export type WashColor = 'deep' | 'base' | 'lift' | 'accent';
export const WASH_COLORS: readonly WashColor[] = ['deep', 'base', 'lift', 'accent'];

/** Options for {@link fadeThroughColor}. */
export interface FadeThroughColorOptions {
  /** Theme colour of the wash (a theme token, never a raw colour). Default 'deep'. */
  color?: WashColor;
  /** Fraction of the window the wash stays fully opaque, 0..0.5. Default 0.1. */
  hold?: number;
}

/** Wash opacity 0..1..0 over progress: ramps up to a plateau of `hold` around p = 0.5, then down. Pure. @example washAt(0.5, 0.1) // 1 */
export const washAt = (p: number, hold = 0.1): number => {
  const h = Math.min(0.5, Math.max(0, hold));
  const half = 0.5 - h / 2;
  const d = Math.abs(p - 0.5) - h / 2;
  return d <= 0 ? 1 : clamp01(1 - d / half);
};

/**
 * fadeThroughColor: the outgoing fades out into a flat theme-colour wash, the incoming fades in out of it. Never two
 * half-opaque scenes at once. Personality: calm, a quiet breath between chapters.
 * @example fadeThroughColor({color: 'deep'})(0.5, {width: 1920, height: 1080, direction: 'left'})
 */
export const fadeThroughColor = (o: FadeThroughColorOptions = {}): TransitionFn => (p) => {
  const hold = o.hold ?? 0.1;
  const lo = 0.5 - hold / 2;
  const hi = 0.5 + hold / 2;
  return {
    incomingOnTop: true,
    wash: washAt(p, hold),
    outgoing: layer({opacity: p >= 1 ? 0 : 1 - clamp01(p / lo)}),
    incoming: layer({opacity: clamp01((p - hi) / (1 - hi))}),
  };
};

/** Options for {@link cardFlip}. */
export interface CardFlipOptions {
  /** Perspective distance as a multiple of the canvas width. Default 1.5. */
  perspective?: number;
  /** Max dimming at the edge-on moment, 0..1. Default 0.35. */
  dim?: number;
}

/**
 * cardFlip: the scene turns like a card, 0 -> 90 degrees (edge-on) -> the next scene turns in from 90 -> 0.
 * 'left'/'right' flip around the vertical axis, 'up'/'down' around the horizontal one. Personality: decisive, a new topic.
 * Under the calm tier the sequence swaps it for fadeThroughColor (no rotation).
 * @example cardFlip({perspective: 1.5})(0.25, {width: 1920, height: 1080, direction: 'left'})
 */
export const cardFlip = (o: CardFlipOptions = {}): TransitionFn => (p, c) => {
  const [dx, dy] = vec(c.direction);
  const horizontal = c.direction === 'left' || c.direction === 'right';
  const half = p < 0.5;
  const out = clamp01(p / 0.5);
  const inn = clamp01((p - 0.5) / 0.5);
  const dim = o.dim ?? 0.35;
  const persp = Math.max(c.width, c.height) * (o.perspective ?? 1.5);
  // 'left': the card's near edge swings toward -x (rotateY negative); up: toward -y (rotateX positive).
  const sign = horizontal ? dx : -dy;
  const angle = (deg: number) => (horizontal ? {rotateY: sign * deg} : {rotateX: sign * deg});
  const done = p >= 1;
  return {
    incomingOnTop: !half,
    outgoing: layer({...angle(90 * out), perspective: persp, opacity: half ? 1 : 0, dim: dim * out}),
    incoming: layer({...(done ? {} : angle(-90 * (1 - inn))), ...(done ? {} : {perspective: persp}), opacity: half ? 0 : 1, dim: dim * (1 - inn)}),
  };
};

/** Options for {@link numberMorph}. */
export interface NumberMorphOptions {
  /** Vertical drift of each scene as a fraction of the canvas height. Default 0.04. */
  drift?: number;
  /** Max blur on the scenes, px (capped at 20). Default 4. */
  maxBlur?: number;
}

/**
 * numberMorph: for scenes that carry a number. The scenes roll past each other like odometer digits (outgoing drifts up
 * and fades, incoming rises from below) while every `<MatchedElement id number>` shared by both scenes morphs its rect and
 * counts its value (see MatchedOverlay). Personality: precise, one figure becomes the next.
 * @example numberMorph({drift: 0.04})(0.5, {width: 1920, height: 1080, direction: 'up'})
 */
export const numberMorph = (o: NumberMorphOptions = {}): TransitionFn => (p, c) => {
  const k = calm(c) ? 0.5 : 1;
  const drift = (o.drift ?? 0.04) * k * c.height;
  const mb = (o.maxBlur ?? 4) * k;
  const [, dy] = vec(c.direction === 'down' ? 'down' : 'up');
  const bell = Math.sin(Math.PI * clamp01(p));
  return {
    incomingOnTop: true,
    outgoing: layer({ty: dy * drift * p, opacity: p >= 1 ? 0 : 1 - clamp01((p - 0.2) / 0.5), blur: mb * bell}),
    incoming: layer({ty: -dy * drift * (1 - p), opacity: clamp01((p - 0.2) / 0.6), blur: mb * bell}),
  };
};

/** Options for {@link slideParallax}. */
export interface SlideParallaxOptions {
  /** How far the outgoing travels compared with the incoming (the parallax), 0..1. Default 0.5. */
  parallax?: number;
  /** Max dimming of the outgoing scene. Default 0.35. */
  dim?: number;
  /** Outgoing end scale (it recedes slightly). Default 0.96. */
  outgoingScale?: number;
}

/**
 * slideParallax: the incoming slides over the outgoing at full speed while the outgoing recedes at half speed, shrinks a
 * little and dims, so the two planes separate in depth. Personality: punchy, forward motion. Under the calm tier the
 * incoming travels only 16% of the canvas while it fades in.
 * @example slideParallax({parallax: 0.5})(0.5, {width: 1920, height: 1080, direction: 'left'})
 */
export const slideParallax = (o: SlideParallaxOptions = {}): TransitionFn => (p, c) => {
  const [dx, dy] = vec(c.direction);
  const dist = extent(c.direction, c);
  const par = o.parallax ?? 0.5;
  const quiet = calm(c);
  const travel = quiet ? 0.16 : 1;
  const out = quiet ? 0.5 : 1;
  return {
    incomingOnTop: true,
    outgoing: layer({
      tx: dx * dist * par * travel * p, ty: dy * dist * par * travel * p,
      scale: lerp(1, 1 - (1 - (o.outgoingScale ?? 0.96)) * out, p), dim: (o.dim ?? 0.35) * out * p,
      opacity: p >= 1 ? 0 : quiet ? 1 - clamp01((p - 0.3) / 0.7) : 1,
    }),
    incoming: layer({tx: -dx * dist * travel * (1 - p), ty: -dy * dist * travel * (1 - p), opacity: quiet ? clamp01(p / 0.6) : 1}),
  };
};
