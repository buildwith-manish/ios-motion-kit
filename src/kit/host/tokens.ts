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
  /** Width / height of the shared image box (the host images are 16:9 canvases). */
  imageAspect: 16 / 9,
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
