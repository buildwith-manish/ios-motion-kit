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
  // ---- Opt-in depth stage (HostReaction `depth`): camera feel + number-behind-shoulder layering ----
  /** Total camera push-in over the beats, as extra scale (0.03 = 3%). Slow, ease-out. */
  cameraPush: 0.03,
  /** Camera drift over the beats, design px, toward the figure's side (parallax shows it as a small relative shift). */
  cameraPan: 18,
  /** DepthLayers depth (0 far .. 1 near) of the layer behind the figure (the number). */
  behindDepth: 0.15,
  /** DepthLayers depth of the figure layer. */
  figureDepth: 0.85,
  /** Height of the behind box as a fraction of canvas height; its content sits on the box bottom. */
  behindHeightRatio: 0.34,
  /** Wide canvas rule: the number sits beside the figure only when the free width beside it is at least this fraction of the canvas width; otherwise it sits above the head. */
  behindWideMinFree: 0.4,
  /** How far the number's inner end tucks behind the shoulder, as a fraction of figure width (wide canvas). Keep inner inset + this below the head inset so the head never covers digits. */
  behindOverlapX: 0.06,
  /** How far the number's bottom edge tucks below the shoulder line, as a fraction of figure height (wide canvas). */
  behindOverlapY: 0.05,
  /** Narrow canvas: gap between the number's bottom edge and the top of the figure box, design px. */
  behindNarrowGap: 24,
  /** Cutout silhouette (measured on the 898x900 blazer-cutout PNGs, as fractions of the image box): row where the shoulders start. */
  cutoutShoulderTop: 0.6,
  /** Silhouette inset from the canvas-inner edge of the box at the shoulder line, per figure side (the image is never mirrored). */
  cutoutShoulderInset: {right: 0.26, left: 0.17},
  /** Silhouette inset of the head/neck from the inner edge of the box (the widest the head reaches toward the number), per figure side. */
  cutoutHeadInset: {right: 0.36, left: 0.26},
} as const;
