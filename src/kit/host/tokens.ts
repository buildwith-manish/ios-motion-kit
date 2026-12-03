/**
 * Host reaction tokens: the only file in src/kit/host/ with raw numbers for visuals.
 * Pixel values are at the 1080 design size and scale with the canvas (multiply by unit(theme) / px(theme, n)).
 */
import type {ElevationKey, RadiusKey} from '../tokens/types';

export const HOST_TOKENS = {
  /** Figure box height as a fraction of canvas height. */
  figureHeightRatio: 0.38,
  /** Distance from the chosen canvas side, design px. */
  sideMargin: 80,
  /** Entry rise from below rest at intensity 1, design px. */
  entryTravel: 140,
  /** Entry tilt at intensity 1, degrees. */
  tiltDeg: 3,
  /** Entry scale start. */
  scaleStart: 0.92,
  /** Peak scale kick during the dissolve. */
  kick: 0.0125,
  /** Total push-in scale over the hold. */
  push: 0.02,
  /** Width / height of the shared image box (the host images are 16:9 canvases). Used by 'card'; 'cutout' uses cutoutImageAspect instead. */
  imageAspect: 16 / 9,
  /** Cutout figure box height as a fraction of canvas height (taller than figureHeightRatio: the cutout bleeds off the bottom edge instead of sitting inside a 16:9 box). */
  cutoutHeightRatio: 0.58,
  /** Width / height of the cutout image box: the blazer-cutout PNGs are 898x900 (near-square), not 16:9 like the card images. */
  cutoutImageAspect: 898 / 900,
  /** How far below the canvas bottom edge the cutout box's bottom sits, design px: hides the flat torso cut off-frame so the figure reads as bleeding off, not just touching the edge. Matches cutoutElevation's own reach (e3's farthest shadow layer is 16px offset + 40px blur = 56), so the hard cut lands where the soft shadow would already have faded. */
  cutoutBleed: 56,
  /** Card corner radius, a key of Theme.radius. */
  cardRadius: 'xl' as RadiusKey,
  /** Hairline border / edge width, design px. */
  hairlineWidth: 1,
  /** Hairline alpha over the theme's primary text colour. */
  hairlineAlpha: 0.28,
  /** Layered soft shadow for the cutout, a key of Theme.elevation. */
  cutoutElevation: 'e3' as ElevationKey,
  /** Entry/exit travel blur cap, px (see gatedTravelBlur). */
  blurMax: 8,
  /** Demo only: font size of the big number, design px. */
  demoNumberSize: 280,
} as const;
