import type {ReactNode} from 'react';

/** Direction the *content* travels (push: both scenes move this way; wipe: the mask edge travels this way). */
export type Direction = 'left' | 'right' | 'up' | 'down';

/** The built-in transitions: six classic ones and four personality transitions (fadeThroughColor, cardFlip, numberMorph, slideParallax). */
export type TransitionKind =
  | 'push' | 'blurDissolve' | 'sheet' | 'zoomThrough' | 'matchedGeometry' | 'wipeMask'
  | 'fadeThroughColor' | 'cardFlip' | 'numberMorph' | 'slideParallax';

/** Every transition name, in documentation order. The single source for the registry, the sequence validator and the docs. */
export const TRANSITION_KINDS: readonly TransitionKind[] = [
  'push', 'blurDissolve', 'sheet', 'zoomThrough', 'matchedGeometry', 'wipeMask',
  'fadeThroughColor', 'cardFlip', 'numberMorph', 'slideParallax',
];

/** Movement tier: 'normal' is the kit default; 'calm' reduces travel, rotation, zoom and blur (see personality.ts). */
export type MotionTier = 'normal' | 'calm';

/** Everything needed to draw one scene layer at one instant. All pure numbers. */
export interface LayerState {
  /** 0..1 */
  opacity: number;
  /** px */
  tx: number;
  /** px */
  ty: number;
  scale: number;
  /** Gaussian blur radius, px (always <= 20). */
  blur: number;
  /** 0..1 scrim over the layer. */
  dim: number;
  /** Corner radius in px (0 = square). */
  radius: number;
  /** 0..1 drop shadow strength (lifted sheets). */
  shadow: number;
  /** CSS mask-image value, if any. */
  mask?: string;
  /** Rotation around the x axis, degrees (cardFlip). Absent = 0. */
  rotateX?: number;
  /** Rotation around the y axis, degrees (cardFlip). Absent = 0. */
  rotateY?: number;
  /** CSS perspective distance in px for the rotations above. */
  perspective?: number;
}

/** Both layers of a transition at progress p, plus which one is drawn on top. */
export interface TransitionLayers {
  outgoing: LayerState;
  incoming: LayerState;
  incomingOnTop: boolean;
  /** 0..1 opacity of a flat colour wash drawn over both layers (fadeThroughColor). Absent = no wash. */
  wash?: number;
}

/** Layer-function context: canvas size and travel direction. */
export interface EffectContext {
  width: number;
  height: number;
  direction: Direction;
  /** Movement tier. Absent = 'normal'. */
  tier?: MotionTier;
}

/** A transition is a pure function of progress. */
export type TransitionFn = (p: number, ctx: EffectContext) => TransitionLayers;

/** Directional motion blur setting: off, on with defaults, or a custom shutter (0..1, 0.5 = 180 degrees). */
export type MotionBlurOption = boolean | {shutter?: number; cap?: number};

/** Axis-aligned rectangle in canvas px. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Corner radius, px. */
  radius?: number;
}

/** Registered content of a matched element. */
export interface MatchedEntry {
  rect: Rect;
  children: ReactNode;
  /** Set by `<MatchedElement number>`: during a numberMorph the overlay counts the value instead of cross-fading. */
  number?: {value: number; render: (value: number) => ReactNode};
}
