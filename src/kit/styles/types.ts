import type {DensityName, GlassTierName, MotionPersonality} from '../tokens/types';

export type Appearance = 'dark' | 'light';
export type {DensityName, MotionPersonality};

/** One appearance of a pack: semantic palette built from iOS system colours. */
export interface PackPalette {
  accent: string;
  gain: string;
  loss: string;
  warning: string;
  neutral: string;
  /** Surface tiers, deepest to lifted. */
  surface: {deep: string; base: string; lift: string};
  /** Text levels. */
  text: {primary: string; secondary: string; tertiary: string};
  /** Decorative tints for ambient backdrops. */
  tint: {a: string; b: string; c: string; d: string};
}

export interface DensityLimits {headlineChars: number; labelChars: number; bullets: number; rows: number}

/** A style pack: palette in dark AND light, glass tier, motion personality, density. */
export interface StylePack {
  name: string;
  /** Appearance used when a project does not choose one. */
  appearance: Appearance;
  palette: Record<Appearance, PackPalette>;
  glassTier: GlassTierName;
  motion: MotionPersonality;
  density: DensityName;
}

/** The only fields a project may override on a pack. */
export interface PackOverrides {
  accent?: string;
  motion?: MotionPersonality;
}
export const PACK_OVERRIDE_KEYS = ['accent', 'motion'] as const;
export const MOTION_PERSONALITIES: readonly MotionPersonality[] = ['calm', 'normal', 'punchy'];

/** `look` in video.project.json for the new packs: a pack name or an extension of one. */
export interface PackLookObject {
  extends: string;
  overrides?: PackOverrides;
}
export type PackLookSpec = string | PackLookObject;

export interface LookIssue {
  path: string;
  message: string;
}
