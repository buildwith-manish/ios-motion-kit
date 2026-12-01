// src/kit/shorts/tokens.ts
//
// Single source of truth for every raw number used by the `shorts` pack.
// Expressed at a 1080-wide canvas (1080x1920). Nothing outside this file
// should contain a raw hex colour or raw px value for this pack.
//
// Pure, seconds-based, fps-parametric: durations are stored in seconds and
// converted to frames by small pure helper functions that take `fps` as an
// argument. Nothing here reads global state, the clock, or a renderer.

/** Canvas the shorts pack is authored against. */
export const CANVAS = {
  width: 1080,
  height: 1920,
} as const;

/** Safe zone for anything that must stay clear of device chrome / UI overlays. */
export const SAFE_ZONE = {
  x: [60, 1020] as const,
  y: [220, 1500] as const,
} as const;

/** 8 px spacing grid. Every spacing value in the pack should be a multiple of this. */
export const GRID = 8;

/** Corner radii. Continuous (squircle-style) corners, one radius family. */
export const RADIUS = {
  /** Outer panel / sheet corners. */
  panel: 40,
  /** Card-level corners (medium). */
  card: 24,
  /** Pills / fully-rounded controls. */
  pill: 9999,
  /** Thumbnail keeps a small, constant radius so a morph reads as one object. */
  thumbnail: 16,
  /** iOS "continuous" corner smoothing factor (superellipse-ish squircle). */
  continuousSmoothing: 0.6,
} as const;

/** Panel-level spacing. */
export const PANEL_PADDING = 40;

/** Row height for pills / bars inside a panel. */
export const ROW_HEIGHT = 84;

/** Typography. */
export const TYPE = {
  /** Headline hero word, minimum size in px. */
  headlineHeroMinPx: 140,
  /** UI label minimum size in px. */
  uiLabelMinPx: 40,
  /** Max lines a headline may wrap to. */
  headlineMaxLines: 2,
  /** Max distinct font weights used on a single screen. */
  maxWeightsPerScreen: 2,
  /** Inter Display (headline) weight range. */
  headlineWeight: { min: 600, max: 700 } as const,
  /** Inter (UI) weight range. */
  uiWeight: { min: 400, max: 600 } as const,
  /** Tight tracking for the headline, in em. */
  headlineTrackingEm: -0.02,
  /** Default (untightened) UI tracking, in em. */
  uiTrackingEm: 0,
} as const;

/** The floating/touchable target. */
export const TOUCH_POINT = {
  diameterPx: 68,
  hairlineOpacity: 0.24,
} as const;

/** Press / raise interaction values, shared by any touchable target. */
export const PRESS = {
  /** Scale applied to a pressed target. Never exceeds this magnitude. */
  scale: 0.96,
  /** Opacity dim applied to a pressed target's fill/content. */
  dimOpacity: 0.85,
  /** Idle -> touched raise, expressed as a scale multiplier range (2-3%). */
  raiseScaleMin: 1.02,
  raiseScaleMax: 1.03,
} as const;

/**
 * Layered elevation shadows: a wide soft ambient shadow plus a tight
 * contact shadow. Values are for the floating target's *resting* state;
 * `PRESS` scales interact with these at the call site, not here.
 */
export const SHADOW = {
  ambient: {
    offsetYPx: 24,
    blurPx: 64,
    spreadPx: 0,
    opacity: 0.28,
  },
  contact: {
    offsetYPx: 2,
    blurPx: 6,
    spreadPx: -1,
    opacity: 0.35,
  },
  /** Tightening applied to the contact shadow while pressed. */
  pressContactBlurPx: 3,
  pressContactOffsetYPx: 1,
} as const;

/** Glass (sheet-tier) material caps. */
export const GLASS = {
  backgroundBlurPx: 28,
  /** Max permitted background blur for any glass tier in this pack. */
  backgroundBlurCapPx: 40,
  saturationBoost: 1.12,
  innerHighlightOpacity: 0.16,
  innerHighlightWidthPx: 1,
  outerBorderOpacity: 0.08,
  outerBorderWidthPx: 1,
  /** Panel fill opacity floor, kept high enough to pass kit:contrast. */
  minFillOpacity: 0.72,
} as const;

/** Thumbnail vignette + play badge. */
export const THUMBNAIL = {
  vignetteOpacity: 0.45,
  vignetteHeightPx: 160,
  playBadgeDiameterPx: 96,
  playBadgeOpacity: 0.85,
} as const;

/** Background drift + grade. Durations in seconds; convert with the helpers below. */
export const BACKGROUND = {
  driftCycleSeconds: 12,
  ditherOpacity: 0.035,
} as const;

/** Colour-grade / finish pass. */
export const FINISH = {
  contrastLift: 0.06,
  blackFloor: 0.02,
  grainOpacity: 0.03,
} as const;

/**
 * Convert a duration in seconds to a whole number of frames at the given fps.
 * Pure: no rounding surprises beyond standard round-half-up.
 */
export function secondsToFrames(seconds: number, fps: number): number {
  return Math.round(seconds * fps);
}

/** Frame count for one full background drift cycle at the given fps. */
export function backgroundDriftFrames(fps: number): number {
  return secondsToFrames(BACKGROUND.driftCycleSeconds, fps);
}

/** Phase (0-1) of the background drift cycle at a given frame and fps. */
export function backgroundDriftPhase(frame: number, fps: number): number {
  const cycle = backgroundDriftFrames(fps);
  if (cycle <= 0) return 0;
  return ((frame % cycle) + cycle) % cycle / cycle;
}

/** Snap an arbitrary px value down to the nearest multiple of the 8px grid. */
export function snapToGrid(px: number): number {
  return Math.round(px / GRID) * GRID;
}
