import {fitText} from '../text/layout';
import type {FontMetrics} from '../text/metrics';
import {swapProgress} from '../text/kineticMath';
import {unitEnter} from '../text/unitMotion';

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

export interface KineticFitOptions {
  maxWidth: number;
  maxFontSize: number;
  minFontSize: number;
  metrics: FontMetrics;
  /** Final tracking in em. */
  trackingEm: number;
  lineHeight: number;
  maxLines: number;
}

export interface KineticLines {
  fontSize: number;
  lines: string[];
  /** False only when even the minimum size does not fit (the caller should shorten the text). */
  fits: boolean;
}

const lineStrings = (layout: {lines: {words: {text: string}[]}[]}): string[] => layout.lines.map((l) => l.words.map((w) => w.text).join(' '));

/**
 * Lines and font size that fit `maxWidth` x `maxLines` at the WIDEST tracking the animation reaches, so no frame overflows.
 * Long strings shrink toward `minFontSize` instead of overflowing.
 */
export const fitKinetic = (text: string, o: KineticFitOptions, extraTrackingEm: number = 0): KineticLines => {
  const r = fitText(text || ' ', {maxWidth: o.maxWidth, maxHeight: o.maxLines * o.lineHeight * o.maxFontSize, maxFontSize: o.maxFontSize, minFontSize: o.minFontSize, maxLines: o.maxLines, metrics: o.metrics, letterSpacingEm: o.trackingEm + extraTrackingEm, lineHeight: o.lineHeight});
  return {fontSize: r.fontSize, lines: lineStrings(r.layout), fits: r.fits};
};

/** Extra tracking (em) a trackingSettle line starts with. */
export const SETTLE_EXTRA_EM = 0.09;

export interface SettleState {
  opacity: number;
  /** Letter spacing in em: final + extra * (1 - progress). Ends exactly on the final value. */
  trackingEm: number;
  /** 0..1 progress. */
  progress: number;
}

/**
 * trackingSettle: a line starts with open tracking and fades in while the spacing closes on an iOS spring to its optical value.
 * Endpoints are exact (progress 0 at `start`, 1 after `duration`); opacity is monotonic.
 */
export const trackingSettleState = (time: number, start: number, o: {duration: number; finalEm: number; extraEm?: number}): SettleState => {
  const p = swapProgress(time, start, o.duration);
  return {opacity: clamp01(p / 0.55), trackingEm: o.finalEm + (o.extraEm ?? SETTLE_EXTRA_EM) * (1 - p), progress: p};
};

export interface CascadeWord {
  text: string;
  line: number;
  /** Start second of this word. */
  start: number;
}

/** Words of the fitted lines in reading order with a start per word: `start + index * gap` (line breaks do not add a pause). */
export const cascadeWords = (lines: string[], start: number, gap: number): CascadeWord[] => {
  const out: CascadeWord[] = [];
  lines.forEach((l, line) => l.split(' ').filter(Boolean).forEach((text) => out.push({text, line, start: start + out.length * gap})));
  return out;
};

/** One cascade word at `time`: rises `rise` px through its mask on a spring, fades fast (the mask hides the rise). */
export const cascadeWordState = (time: number, wordStart: number, o: {response: number; rise: number}): {opacity: number; y: number} => {
  const s = unitEnter(time, wordStart, {response: o.response, rise: o.rise, blur: 0, scale: 1, fastFade: true});
  return {opacity: s.opacity, y: s.y};
};

/** Time (s) when the last word of a cascade has settled (within the spring's tail). */
export const cascadeEnd = (wordCount: number, start: number, gap: number, response: number): number => start + Math.max(0, wordCount - 1) * gap + response * 2.2;

