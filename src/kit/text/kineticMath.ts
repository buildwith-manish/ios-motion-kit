import {iosSpring} from '../motion';
import {layoutText} from './layout';
import {measureText, type FontMetrics} from './metrics';
import {unitEnter, type UnitState} from './unitMotion';

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Smallest sizes kinetic components allow (px): body text and labels. */
export const KINETIC_MIN_TEXT = 28;
export const KINETIC_MIN_LABEL = 36;

export interface BreakOptions {
  fontSize: number;
  maxWidth: number;
  metrics: FontMetrics;
  /** Letter spacing in em. */
  tracking?: number;
  maxLines?: number;
}

/** Lines of `text` from the width table (no DOM). "\n" forces a break. @example breakLines('a b c', {fontSize: 96, maxWidth: 400, metrics: INTER_700}) */
export const breakLines = (text: string, o: BreakOptions): string[] =>
  layoutText(text, {fontSize: o.fontSize, metrics: o.metrics, letterSpacingEm: o.tracking ?? 0, maxWidth: o.maxWidth, maxLines: o.maxLines, lineHeight: 1.1}).lines.map((l) => l.words.map((w) => w.text).join(' '));

/** Start second of each line: `start + i * gap`. */
export const lineStarts = (n: number, start: number, gap: number): number[] => Array.from({length: n}, (_, i) => start + i * gap);

/** One masked line at `time` (s): rises `rise` px on an iOS spring, fades fast (the mask hides the rise). */
export const lineMaskState = (time: number, index: number, o: {start: number; gap: number; response: number; rise: number}): UnitState =>
  unitEnter(time, o.start + index * o.gap, {response: o.response, rise: o.rise, blur: 0, scale: 1, fastFade: true});

/** Swap progress 0..1 at `time` (s): spring renormalised to land on exactly 1 at `start + duration`. */
export const swapProgress = (time: number, start: number, duration: number): number => {
  const e = time - start;
  if (e <= 0) return 0;
  if (e >= duration) return 1;
  const r = duration * 0.95;
  return clamp01(iosSpring(e, r) / iosSpring(duration, r));
};

export interface SwapState {
  out: {opacity: number; y: number; blur: number};
  in: {opacity: number; y: number; blur: number};
}

/** Cross-fade with a small vertical move (`travel` px) and blur (<= `blur` px). Endpoints exact; opacities monotonic. */
export const swapState = (p: number, travel: number, blur: number = 4): SwapState => {
  const q = clamp01(p);
  return {
    out: {opacity: 1 - clamp01(q / 0.7), y: -travel * q, blur: blur * q},
    in: {opacity: clamp01((q - 0.2) / 0.8), y: travel * (1 - q), blur: blur * (1 - q)},
  };
};

/** Container width while swapping: both strings measured with the width table, blended by progress (no jump at either end). */
export const swapWidth = (p: number, from: string, to: string, fontSize: number, metrics: FontMetrics, tracking: number = 0): number => {
  const a = measureText(from, fontSize, metrics, tracking);
  const b = measureText(to, fontSize, metrics, tracking);
  return a + (b - a) * clamp01(p);
};

export interface EmphasisOptions {
  /** Spring response, s. */
  response?: number;
  /** Spring bounce 0..0.4. Default 0.12. */
  bounce?: number;
  /** Final scale. Default 1.12. */
  scaleTo?: number;
  /** Hard cap on scale (no overshoot above it). Default scaleTo. */
  cap?: number;
}

export interface EmphasisState {
  /** Spring progress, clamped 0..1. */
  p: number;
  scale: number;
  /** Index into the weight ladder (0 = lightest). */
  weightIndex: number;
}

/** Scale and weight step of an emphasised word at `time` (s). Scale is capped; weight steps through `steps` rungs. */
export const emphasisState = (time: number, start: number, o: EmphasisOptions = {}, steps: number = 4): EmphasisState => {
  const {response = 0.5, bounce = 0.12, scaleTo = 1.12} = o;
  const cap = o.cap ?? scaleTo;
  const e = time - start;
  if (e <= 0) return {p: 0, scale: 1, weightIndex: 0};
  const raw = iosSpring(e, response, {bounce});
  const p = clamp01(raw);
  return {p, scale: Math.min(cap, 1 + (scaleTo - 1) * raw), weightIndex: Math.round(p * (steps - 1))};
};

/** Weight ladder 400/500/600/700 from the theme weights (light and medium are optional there). */
export const weightLadder = (w: {light?: number; medium?: number; regular: number; bold: number}): number[] => [w.light ?? 400, w.medium ?? 500, w.regular, w.bold];

/** Reserved box width for an emphasised word: its width at the heaviest weight, so neighbours never move. */
export const emphasisBoxWidth = (word: string, fontSize: number, heaviest: FontMetrics, tracking: number = 0): number => measureText(word, fontSize, heaviest, tracking);
