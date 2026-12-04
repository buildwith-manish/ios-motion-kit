/**
 * Pure geometry for SegmentBar: one bar for a total split into labelled segments, where one segment can be the hero
 * ("remainder"). No React, no theme. Widths are px in bar-local space (x = 0 is the bar's left edge).
 *
 * - Shares: `trueShare` is value / total and always drives the number shown.
 * - Minimum sliver: the hero (when its value is > 0) never renders thinner than `max(minSliverPx, minSliverFraction * width)`;
 *   the other segments give up the room proportionally, so the bar still ends at `width`. Off unless one is given.
 * - Negative remainder: the hero has no width inside the bar; the others keep their true scale, so they run past the total
 *   mark and the overflow is the hero rect. A cap keeps a huge overflow on the canvas (everything scales together).
 */
import type {Tone} from '../dataviz/common';
import {stackedShares} from './stackedParts';

export interface SegmentInput {
  id: string;
  label: string;
  /** Amount in the units of `total`. The hero may use 'remainder' (total minus the others, can be negative). */
  value: number | 'remainder';
  /** Colour tone override. Default: accent for the hero, neutral for the rest. */
  tone?: Tone;
}

export interface SegmentBarSpec {
  total: number;
  segments: readonly SegmentInput[];
  /** Id of the hero segment. Default: none (no segment is the hero). */
  hero?: string;
  /** Minimum hero width in px. Default off. */
  minSliverPx?: number;
  /** Minimum hero width as a fraction of the bar width (0..1). Default off. */
  minSliverFraction?: number;
  /** Largest overflow, as a fraction of the bar width, before the whole bar is scaled down to fit. Default 0.25. */
  overflowCap?: number;
}

export interface SegmentPlace {
  id: string;
  label: string;
  tone?: Tone;
  isHero: boolean;
  /** Resolved amount (a 'remainder' is worked out here). */
  value: number;
  /** value / total, never clamped. */
  trueShare: number;
  /** Whole percent of the total. Sums to 100 when nothing is negative. */
  percent: number;
  /** Left edge and width in px, in the bar's local space. */
  x: number;
  width: number;
  /** True when the minimum sliver made the hero wider than its true share. */
  clamped: boolean;
  /** True for a hero with a negative value: its rect is the overflow past the total mark. */
  negative: boolean;
}

export interface SegmentBarLayout {
  places: SegmentPlace[];
  /** Where the total ends, px. Equals `width` unless a huge overflow was scaled down. */
  totalX: number;
  /** Width past the total mark (negative remainder), px; 0 otherwise. */
  overflowPx: number;
  /** Everything drawn spans 0..extent. */
  extent: number;
  /** True when the minimum sliver kicked in (drives the magnifier). */
  sliverActive: boolean;
}

export interface Rect {x: number; y: number; width: number; height: number}

export const DEFAULT_OVERFLOW_CAP = 0.25;

const slack = (n: number): number => 1e-9 * Math.max(1, Math.abs(n));

/** The width the minimum asks for, px (0 when neither option is set). */
export const minSliverWidth = (width: number, minSliverPx?: number, minSliverFraction?: number): number =>
  Math.max(0, minSliverPx ?? 0, (minSliverFraction ?? 0) * width);

/** Clamp one true width up to the minimum. `clamped` is true only when the minimum made it wider. */
export const clampSliver = (trueWidth: number, minWidth: number): {width: number; clamped: boolean} =>
  trueWidth > 0 && trueWidth < minWidth ? {width: minWidth, clamped: true} : {width: Math.max(0, trueWidth), clamped: false};

/** Validate and resolve amounts; the hero's 'remainder' is total minus the others. */
export const resolveSegmentValues = (spec: SegmentBarSpec): number[] => {
  const {total, segments, hero} = spec;
  if (!Number.isFinite(total) || total <= 0) throw new RangeError('SegmentBar total must be a finite number > 0');
  if (segments.length < 1) throw new RangeError('SegmentBar needs at least one segment');
  if (hero !== undefined && !segments.some((s) => s.id === hero)) throw new RangeError(`SegmentBar hero "${hero}" is not one of the segments`);
  if (new Set(segments.map((s) => s.id)).size !== segments.length) throw new RangeError('SegmentBar segment ids must be unique');
  if (segments.some((s) => s.value === 'remainder' && s.id !== hero)) throw new RangeError("Only the hero segment can use 'remainder'");
  const others = segments.reduce((a, s) => (s.value === 'remainder' ? a : s.id === hero ? a : a + (s.value as number)), 0);
  const values = segments.map((s) => {
    if (s.value === 'remainder') return total - others;
    if (!Number.isFinite(s.value)) throw new RangeError(`SegmentBar segment "${s.id}" needs a finite value`);
    if (s.value < 0 && s.id !== hero) throw new RangeError(`SegmentBar segment "${s.id}" cannot be negative (only the hero can)`);
    return s.value;
  });
  const sum = values.reduce((a, b) => a + b, 0);
  if (sum > total + slack(total) && !values.some((v, i) => v < 0 && segments[i].id === hero)) {
    throw new RangeError('SegmentBar segments add up to more than the total; make the hero the remainder');
  }
  return values;
};

/** Layout of the whole bar for a given pixel width. */
export const segmentBarLayout = (spec: SegmentBarSpec, width: number): SegmentBarLayout => {
  const values = resolveSegmentValues(spec);
  const {total, segments, hero} = spec;
  const heroIndex = hero === undefined ? -1 : segments.findIndex((s) => s.id === hero);
  const heroValue = heroIndex >= 0 ? values[heroIndex] : 0;
  const negative = heroIndex >= 0 && heroValue < 0;
  const cap = spec.overflowCap ?? DEFAULT_OVERFLOW_CAP;
  const overflowValue = negative ? -heroValue : 0;
  const overflowFraction = overflowValue / total;
  // Scale: px per unit of value. A huge overflow shrinks everything so it still fits (true scale kept).
  const pxPerValue = negative && overflowFraction > cap ? (width * (1 + cap)) / (total * (1 + overflowFraction)) : width / total;

  const percents = stackedShares(segments.map((s, i) => ({id: s.id, label: s.label, value: Math.max(0, values[i])})));
  const minW = heroIndex >= 0 && !negative && heroValue > 0 ? minSliverWidth(width, spec.minSliverPx, spec.minSliverFraction) : 0;
  const trueHeroW = heroValue > 0 ? heroValue * pxPerValue : 0;
  const hero_ = clampSliver(trueHeroW, minW);
  // Room taken from the others so the bar still ends at `width` after the hero grew.
  const othersTrue = values.reduce((a, v, i) => (i === heroIndex ? a : a + v * pxPerValue), 0);
  const shrink = hero_.clamped && othersTrue > 0 ? Math.max(0, (othersTrue - (hero_.width - trueHeroW)) / othersTrue) : 1;

  let x = 0;
  const places: SegmentPlace[] = segments.map((s, i) => {
    const isHero = i === heroIndex;
    const trueShare = values[i] / total;
    const percent = negative || percents.every((p) => p.percent === 0) ? Math.round(trueShare * 100) : percents[i].percent;
    let w: number;
    let clamped = false;
    if (isHero) {
      w = negative ? 0 : hero_.width;
      clamped = hero_.clamped;
    } else {
      w = values[i] * pxPerValue * shrink;
    }
    const place: SegmentPlace = {id: s.id, label: s.label, tone: s.tone, isHero, value: values[i], trueShare, percent, x, width: w, clamped, negative: isHero && negative};
    x += w;
    return place;
  });

  const overflowPx = overflowValue * pxPerValue;
  if (negative) {
    // The hero rect is the overflow, starting at the total mark.
    const h = places[heroIndex];
    h.x = total * pxPerValue;
    h.width = overflowPx;
  }
  const totalX = total * pxPerValue;
  return {places, totalX, overflowPx, extent: totalX + overflowPx, sliverActive: hero_.clamped};
};

/**
 * The width SegmentBar lays out at so everything it draws, including an overflow past the total mark, fits in `width`.
 * Layout is linear in width, so one extra pass finds it. The rendered bar then spans exactly 0..width.
 * @example const w = fittedSegmentBarWidth(spec, 1840); const layout = segmentBarLayout(spec, w);
 */
export const fittedSegmentBarWidth = (spec: SegmentBarSpec, width: number): number => {
  const extent = segmentBarLayout(spec, width).extent;
  return extent > width ? (width * width) / extent : width;
};

/** The hero's rect, in the bar's local space (or shifted by `origin`), so a morph can target it. Undefined without a hero. */
export const heroSegmentRect = (spec: SegmentBarSpec, width: number, height: number, origin: {x: number; y: number} = {x: 0, y: 0}): Rect | undefined => {
  const layout = segmentBarLayout(spec, width);
  const h = layout.places.find((p) => p.isHero);
  return h ? {x: origin.x + h.x, y: origin.y, width: h.width, height} : undefined;
};
