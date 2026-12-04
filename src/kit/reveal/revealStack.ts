/** Pure geometry and timing for the opt-in reveal-card stack. Times are seconds and every result is deterministic. */
import {iosSpring} from '../motion';

export type RevealStackOrientation = 'stack' | 'topRail' | 'bottomRail';
export type RevealStackVariation = 'none' | 'alternate' | 'left' | 'right';
export type RevealStackCalloutSide = 'none' | 'left' | 'right';

export const REVEAL_STACK_DEFAULT_MAX_VISIBLE_DEPTH = 3;
export const REVEAL_STACK_SCALE_STEP = 0.055;
export const REVEAL_STACK_Y_STEP = 32;
export const REVEAL_STACK_RAIL_Y_STEP = 22;
export const REVEAL_STACK_OPACITY_STEP = 0.18;
export const REVEAL_STACK_RAIL_OPACITY_STEP = 0.14;
export const REVEAL_STACK_ENTRY_DISTANCE = 92;
export const REVEAL_STACK_CAMERA_DISTANCE = 12;

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));
const finite = (value: number, name: string): number => {
  if (!Number.isFinite(value)) throw new RangeError(`RevealStack: ${name} must be finite`);
  return value;
};

const validDepth = (value: number): number => {
  if (!Number.isInteger(value) || value < 1) throw new RangeError('RevealStack: maxVisibleDepth must be a positive whole number');
  return value;
};

export interface RevealStackGeometryOptions {
  orientation?: RevealStackOrientation;
  maxVisibleDepth?: number;
  scaleStep?: number;
  /** Design px offset added per depth. */
  yStep?: number;
  opacityStep?: number;
}

export interface RevealStackGeometry {
  /** Fractional depth, clamped to `maxVisibleDepth`. */
  depth: number;
  scale: number;
  /** Design px y-offset; negative points toward the top rail. */
  y: number;
  opacity: number;
}

/**
 * Scale, y-offset and opacity falloff for one depth. `stack` is the landscape deck;
 * `topRail` and `bottomRail` keep the active card readable on a phone while previous cards peek into a rail.
 */
export const revealStackGeometry = (depth: number, options: RevealStackGeometryOptions = {}): RevealStackGeometry => {
  const rawDepth = finite(depth, 'depth');
  if (rawDepth < 0) throw new RangeError('RevealStack: depth must be zero or greater');
  const orientation = options.orientation ?? 'stack';
  const maxVisibleDepth = validDepth(options.maxVisibleDepth ?? REVEAL_STACK_DEFAULT_MAX_VISIBLE_DEPTH);
  const rail = orientation !== 'stack';
  const scaleStep = finite(options.scaleStep ?? REVEAL_STACK_SCALE_STEP, 'scaleStep');
  const yStep = finite(options.yStep ?? (rail ? REVEAL_STACK_RAIL_Y_STEP : REVEAL_STACK_Y_STEP), 'yStep');
  const opacityStep = finite(options.opacityStep ?? (rail ? REVEAL_STACK_RAIL_OPACITY_STEP : REVEAL_STACK_OPACITY_STEP), 'opacityStep');
  const d = Math.min(rawDepth, maxVisibleDepth);
  const direction = orientation === 'topRail' ? -1 : 1;
  return {
    depth: d,
    scale: Math.max(0.5, 1 - scaleStep * d),
    y: direction * yStep * d,
    opacity: Math.max(rail ? 0.42 : 0.32, 1 - opacityStep * d),
  };
};

export interface RevealStackVariationState {
  calloutSide: RevealStackCalloutSide;
  /** -1 enters/pushes left, +1 enters/pushes right, 0 keeps the stack centred. */
  direction: -1 | 0 | 1;
}

/** Resolve the per-card variation. `alternate` starts on the left and flips on every card index. */
export const revealStackVariation = (index: number, variation: RevealStackVariation = 'none'): RevealStackVariationState => {
  if (!Number.isInteger(index) || index < 0) throw new RangeError('RevealStack: variation index must be a non-negative whole number');
  const direction: -1 | 0 | 1 = variation === 'none' ? 0 : variation === 'left' ? -1 : variation === 'right' ? 1 : index % 2 === 0 ? -1 : 1;
  return {calloutSide: direction === 0 ? 'none' : direction < 0 ? 'left' : 'right', direction};
};

/** Last reveal index whose time has passed. Returns -1 before the first reveal. */
export const revealStackCurrentIndex = (revealTimes: readonly number[], time: number): number => {
  const t = finite(time, 'time');
  let current = -1;
  revealTimes.forEach((at, index) => {
    if (finite(at, `revealTimes[${index}]`) <= t) current = index;
  });
  return current;
};

export interface RevealStackStateOptions {
  maxVisibleDepth?: number;
  orientation?: RevealStackOrientation;
  variation?: RevealStackVariation;
  /** Spring response for the new top card slam. Default 0.52 s. */
  slamResponse?: number;
  /** Spring response for cards moving one depth back. Default 0.62 s. */
  depthResponse?: number;
  /** Spring response for the camera push. Default 0.8 s. */
  cameraResponse?: number;
}

export type RevealStackOptions = RevealStackStateOptions;

/** Validate JSON-friendly stack options before a frame renders. */
export const validateRevealStackOptions = (value: unknown, name = 'stackOptions'): void => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new RangeError(`${name} must be an object`);
  const options = value as Record<string, unknown>;
  if (options.maxVisibleDepth !== undefined && (!Number.isInteger(options.maxVisibleDepth) || (options.maxVisibleDepth as number) < 1)) {
    throw new RangeError(`${name}.maxVisibleDepth must be a positive whole number`);
  }
  if (options.orientation !== undefined && !['stack', 'topRail', 'bottomRail'].includes(String(options.orientation))) {
    throw new RangeError(`${name}.orientation must be "stack", "topRail" or "bottomRail"`);
  }
  if (options.variation !== undefined && !['none', 'alternate', 'left', 'right'].includes(String(options.variation))) {
    throw new RangeError(`${name}.variation must be "none", "alternate", "left" or "right"`);
  }
  for (const key of ['slamResponse', 'depthResponse', 'cameraResponse'] as const) {
    const response = options[key];
    if (response !== undefined && (typeof response !== 'number' || !Number.isFinite(response) || response <= 0)) {
      throw new RangeError(`${name}.${key} must be positive and finite`);
    }
  }
};

export interface RevealStackCardState {
  index: number;
  /** Fractional depth; 0 is active and each completed reveal adds one. */
  depth: number;
  scale: number;
  /** Design px y-offset. */
  y: number;
  /** Design px x-offset used by the callout/card entry variation. */
  x: number;
  opacity: number;
  enter: number;
  /** Newer cards paint above older cards, including throughout the slam. */
  zIndex: number;
  calloutSide: RevealStackCalloutSide;
}

export interface RevealStackMotionState {
  currentIndex: number;
  revealAt: number;
  cards: RevealStackCardState[];
  camera: {
    progress: number;
    scale: number;
    /** Design px drift in the variation direction. */
    x: number;
    direction: -1 | 0 | 1;
  };
}

/**
 * Pure stack state at `time`. `currentIndex` is the logical top card; `revealTimes` is the absolute second each card
 * became top. The previous card springs from depth 0 to 1 at the next reveal, then continues one depth at a time.
 */
export const revealStackState = (time: number, currentIndex: number, revealTimes: readonly number[], options: RevealStackStateOptions = {}): RevealStackMotionState => {
  const t = finite(time, 'time');
  if (!revealTimes.length) throw new RangeError('RevealStack: revealTimes cannot be empty');
  if (!Number.isInteger(currentIndex) || currentIndex < 0 || currentIndex >= revealTimes.length) {
    throw new RangeError('RevealStack: currentIndex must index revealTimes');
  }
  revealTimes.forEach((at, index) => {
    finite(at, `revealTimes[${index}]`);
    if (index > 0 && at <= revealTimes[index - 1]) throw new RangeError('RevealStack: revealTimes must increase');
  });
  validateRevealStackOptions(options, 'RevealStack');
  const maxVisibleDepth = validDepth(options.maxVisibleDepth ?? REVEAL_STACK_DEFAULT_MAX_VISIBLE_DEPTH);
  const orientation = options.orientation ?? 'stack';
  const variation = options.variation ?? 'none';
  const slamResponse = finite(options.slamResponse ?? 0.52, 'slamResponse');
  const depthResponse = finite(options.depthResponse ?? 0.62, 'depthResponse');
  const cameraResponse = finite(options.cameraResponse ?? 0.8, 'cameraResponse');
  const revealAt = revealTimes[currentIndex];
  const start = Math.max(0, currentIndex - maxVisibleDepth + 1);
  const cards: RevealStackCardState[] = [];
  for (let index = start; index <= currentIndex; index++) {
    let depth = 0;
    for (let next = index + 1; next <= currentIndex; next++) {
      depth += iosSpring(t - revealTimes[next], depthResponse, {bounce: 0.08});
    }
    const enter = iosSpring(t - revealTimes[index], slamResponse, {bounce: 0.16});
    const geometry = revealStackGeometry(depth, {orientation, maxVisibleDepth});
    const variationState = revealStackVariation(index, variation);
    const entry = 1 - clamp01(enter);
    cards.push({
      index,
      depth,
      scale: geometry.scale * (0.88 + 0.12 * enter),
      y: geometry.y,
      x: variationState.direction * entry * REVEAL_STACK_ENTRY_DISTANCE,
      opacity: geometry.opacity * clamp01(enter * 1.35),
      enter,
      zIndex: index + 1,
      calloutSide: variationState.calloutSide,
    });
  }
  const currentVariation = revealStackVariation(currentIndex, variation);
  const cameraProgress = iosSpring(t - revealAt, cameraResponse, {bounce: 0.08});
  return {
    currentIndex,
    revealAt,
    cards,
    camera: {
      progress: cameraProgress,
      scale: 1 + 0.018 * cameraProgress,
      x: currentVariation.direction * cameraProgress * REVEAL_STACK_CAMERA_DISTANCE,
      direction: currentVariation.direction,
    },
  };
};
