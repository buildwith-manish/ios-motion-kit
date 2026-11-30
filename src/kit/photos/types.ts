import type {ElevationKey} from '../tokens';

/** Where PhotoLayer / ObjectStage take their images from. 'placeholder' draws synthetic images in code (CI demos, no downloads). */
export type PhotoSource = 'assets' | 'placeholder';

export type ScrimKind = 'auto' | 'dark' | 'light';

export interface PlateOptions {
  /** Plate name from assets.index.json (housing, food, ...). */
  name: string;
  /** 'auto' follows the theme background; 'dark' / 'light' pick the darker / lighter of the theme's background and text colours. Default 'auto'. */
  scrim?: ScrimKind;
  /** Scrim opacity 0-1. Default 0.55. */
  scrimStrength?: number;
  /** Blur in design units (1080 short side), clamped to 0-24. Default 6. */
  blur?: number;
  /** Vignette strength 0-1. Default 0.4. */
  vignette?: number;
  /** Extra scale reached at the end of `pushSeconds` (slow push). Default 0.06; 0 = none. */
  push?: number;
  /** Seconds the push takes. Default 14. */
  pushSeconds?: number;
}

export interface ObjectOptions {
  /** Object name from assets.index.json (house, car, ...). */
  name: string;
  /** Height as a share of the plate column's width, 0-1.2. Default 0.78. */
  size?: number;
  /** Theme elevation token for the shadow. Default 'e3'. */
  elevation?: ElevationKey;
  /** Subtle vertical float. Default true. */
  float?: boolean;
  /** Seconds after the scene starts before the spring entrance. Default 0.25. */
  delay?: number;
}
