/** Type definitions for the kit theme system. Pure types, no runtime code. */

/** A CSS cubic-bezier as [x1, y1, x2, y2]. */
export type Bezier = readonly [number, number, number, number];

/** Output canvas. The kit works at any size; defaults are 1920x1080 @ 60 fps. */
export interface Canvas {
  fps: number;
  width: number;
  height: number;
}

/** Page background tiers, deepest to lightest-lifted. */
export interface BackgroundColors {
  /** Deepest tier (page edge / vignette). */
  deep: string;
  /** Main page tier. */
  base: string;
  /** Raised tier (gradient highlight, big surfaces). */
  lift: string;
}

export interface TextColors {
  primary: string;
  secondary: string;
  tertiary: string;
}

export interface SemanticColors {
  positive: string;
  warning: string;
  negative: string;
}

/** Decorative tints for ambient backdrops, so glass has colour to blur. Never for text or data. */
export interface TintColors {
  a: string;
  b: string;
  c: string;
  d: string;
}

export interface ThemeColors {
  background: BackgroundColors;
  text: TextColors;
  /** Fills, icons and graphics only. Text in the accent hue must use `accentText`. */
  accent: string;
  /** Accent-hued TEXT colour, derived with ensureContrast against the glass-over-worst-backdrop composites. */
  accentText: string;
  /** Highest alpha an ambient orb/tint reaches behind text (0-1). The worst-case backdrop list uses it; the Atmosphere background must not exceed it. */
  orbMaxAlpha: number;
  /** Text/icon colour that sits on top of `accent`. */
  onAccent: string;
  semantic: SemanticColors;
  tint: TintColors;
}

export type GlassTierName = 'card' | 'pill' | 'chip' | 'sheet';
/** Tiers <Glass> accepts: the four theme tiers plus the opt-in 'liquid' tier (derived from `card`, not stored in the theme). */
export type GlassTierProp = GlassTierName | 'liquid';
export type RadiusKey = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl' | 'pill';
export type SpacingKey = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 8 | 10 | 12 | 16 | 20;
export type TypeRole = 'display' | 'title' | 'body' | 'caption' | 'number';
export type FontRole = 'display' | 'body';
/** Roles of the finer type scale (Theme.typeScale). */
export type TypeScaleRole = 'hero' | 'number' | 'figure' | 'title' | 'stat' | 'label' | 'caption' | 'footnote';
export type WeightRole = 'regular' | 'bold';
/** Optional extra weights (theme.weights.light = 400, medium = 500) for display numerals; absent on older custom themes. */
export type ExtraWeightRole = 'light' | 'medium';
/** Extra type-scale roles (typeScaleOf() always has them; custom Theme.typeScale may omit them). */
export type TypeScaleExtraRole = 'heroLight';
export type EasingName = 'ios' | 'standard' | 'decelerate' | 'accelerate';
export type SafeKind = 'title' | 'action';

/** One box-shadow layer. Values are px at the 1080 design size; they scale with the canvas. */
export interface ShadowSpec {
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: string;
}

/** Elevation levels: e0 (flat) .. e4 (highest). */
export type ElevationKey = 'e0' | 'e1' | 'e2' | 'e3' | 'e4';

/** One elevation step: stacked shadow layers plus the glass tier that reads best at that height. */
export interface ElevationSpec {
  /** Zero or more stacked box-shadow layers, darkest/tightest first. Empty at e0 (flat). */
  shadows: ShadowSpec[];
  /** Which `Theme.glass` tier this elevation pairs with. */
  glassTier: GlassTierName;
}

/** Everything needed to draw one glass tier. */
export interface GlassTierSpec {
  /** Faint dark underlay so text stays readable over bright backdrops. */
  underlay: string;
  /** Gradient fill over the underlay, from top-left (`fillFrom`) to bottom-right (`fillTo`). */
  fillFrom: string;
  fillTo: string;
  /** backdrop-filter blur radius, px at the 1080 design size. */
  blurPx: number;
  /** backdrop-filter saturate, percent. */
  saturatePct: number;
  /** Specular rim gradient: bright top-left -> `rimMid` at 45% -> near 0 bottom-right. */
  rimFrom: string;
  rimMid: string;
  rimTo: string;
  /** Rim thickness, px at the 1080 design size. */
  rimWidthPx: number;
  /** Inset top highlight (a 1px line along the top edge). */
  insetHighlight: {y: number; color: string};
  /** Tight contact shadow and wide soft shadow. */
  shadowTight: ShadowSpec;
  shadowWide: ShadowSpec;
  /** Colour of the one-shot shimmer sweep. */
  shimmer: string;
  /** Default corner radius, a key of `Theme.radius`. */
  radius: RadiusKey;
}

/** Type-scale entry of Theme.typeScale: a TypeStyle plus the fit range (design px) used by numberSize()/fitText(). */
export interface TypeScaleEntry extends Omit<TypeStyle, 'weight'> {
  /** Theme weight role; 'light' / 'medium' are the optional extras. */
  weight: WeightRole | ExtraWeightRole;
  /** Smallest size the role may shrink to when fitting. Never below the layout-lint minimum for its kind. */
  min: number;
  /** Largest size the role may grow to when fitting. */
  max: number;
}

/** Type-scale entry. `size` is px at the 1080 design size. */
export interface TypeStyle {
  size: number;
  /** Unitless line-height multiplier. */
  lineHeight: number;
  /** Letter-spacing in em. */
  tracking: number;
  family: FontRole;
  weight: WeightRole;
  /** Apply tabular figures. */
  tabular: boolean;
}

/** Fractions (0-1) of the canvas to inset on each side. Left/right are of width, top/bottom of height. */
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface SafeAreaSet {
  title: Insets;
  action: Insets;
}

export interface MotionTokens {
  /** Spring response times in seconds (kit/motion iosSpring). */
  spring: {SNAPPY: number; SMOOTH: number; GENTLE: number};
  /** Fixed durations in seconds. */
  duration: {instant: number; fast: number; base: number; slow: number; hero: number};
  /** Stagger gaps in seconds. */
  stagger: {tight: number; base: number; loose: number};
  /** Easing curves as cubic-bezier control points. */
  easing: Record<EasingName, Bezier>;
}

/** Motion personality of a style pack: scales spring response, stagger and duration tokens (docs/style-pack-api.md). */
export type MotionPersonality = 'calm' | 'normal' | 'punchy';
/** How much text a screen carries (limits in styles/density.ts). */
export type DensityName = 'airy' | 'balanced' | 'dense';

/** Semantic style of a theme built from a style pack. Read it with `styleOf(theme)` (always defined, also for old themes). */
export interface ThemeStyle {
  pack: string;
  appearance: 'dark' | 'light';
  /** Text-safe gain and loss colours (pass contrast on canvas and every glass tier). Never the only cue: pair with an arrow or sign. */
  gain: string;
  loss: string;
  /** Graphic fills for bars, rings and lines (>= 3:1 on the base background). */
  gainFill: string;
  lossFill: string;
  neutral: string;
  /** Glass tier that suits hero panels in this pack. */
  glassTier: GlassTierName;
  motion: MotionPersonality;
  density: DensityName;
}

/** The complete theme. Every kit component reads only from this. */
export interface Theme {
  name: string;
  canvas: Canvas;
  colors: ThemeColors;
  glass: Record<GlassTierName, GlassTierSpec>;
  /** Shadow-layer elevation scale e0..e4; optional so older custom themes stay valid (read with `theme.elevation?.[key]`). */
  elevation?: Record<ElevationKey, ElevationSpec>;
  /** Optional shared look (light direction, shadow softness, light intensities, grade). Absent = today's output, byte for byte. Read with lookOf(). */
  look?: DeepPartial<import('./look').Look>;
  /** px at the 1080 design size. */
  radius: Record<RadiusKey, number>;
  /** 4pt grid: key n = n * 4 px at the 1080 design size. */
  spacing: Record<SpacingKey, number>;
  type: Record<TypeRole, TypeStyle>;
  /** Finer scale: hero, number, figure, title, stat, label, caption, footnote. Optional so older custom themes stay valid; read it with typeScaleOf(). */
  typeScale?: Record<TypeScaleRole, TypeScaleEntry> & Partial<Record<TypeScaleExtraRole, TypeScaleEntry>>;
  fonts: Record<FontRole, string>;
  /** Set by applyTypeSystem(theme, 'ios'); absent = today's Inter-only type. Read with theme.typeSystem === 'ios'. */
  typeSystem?: 'ios';
  /** regular + bold always; light (400) and medium (500) are optional extras. */
  weights: Record<WeightRole, number> & Partial<Record<ExtraWeightRole, number>>;
  safeArea: {landscape: SafeAreaSet; portrait: SafeAreaSet};
  motion: MotionTokens;
  /** Set by themes built from a style pack; absent on older themes. Read with styleOf(). */
  style?: ThemeStyle;
}

/** Recursive partial for theme overrides. Tuples (beziers) are replaced whole, not merged. */
export type DeepPartial<T> = T extends readonly unknown[] ? T : T extends object ? {[K in keyof T]?: DeepPartial<T[K]>} : T;

/** Rectangle in canvas px, as returned by safeRect(). */
export interface SafeRect {
  top: number;
  right: number;
  bottom: number;
  left: number;
  width: number;
  height: number;
}
