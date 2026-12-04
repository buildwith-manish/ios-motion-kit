/**
 * Pure helpers for the `budgetBar` scene: the SegmentBar spec a scene asks for, the entrance timeline, the canvas
 * layout (title, hero card, bar, caption), the morph rect of the hero segment, and validation. No React; time is in
 * seconds, px are canvas px at the theme's canvas size.
 */
import {fittedSegmentBarWidth, heroSegmentRect, resolveSegmentValues, segmentBarLayout, type Rect, type SegmentBarSpec, type SegmentPlace} from '../charts/segmentBar';
import {magnifierTopRoom, segmentBarSizing, segmentSettleTime} from '../charts/segmentMotion';
import {textWidthPx} from '../dataviz/common';
import {consistentFormat} from '../text/consistentFormat';
import {formatNumber, FORMAT_PRESETS, type FormatSpec} from '../text/format';
import {fitText} from '../text/layout';
import {metricsForTheme} from '../text/metrics';
import {numberSize} from '../text/numberSize';
import {safeRect, space, unit, type Theme} from '../tokens';
import type {BudgetBarSceneData, SceneDefinition} from './types';

export const BUDGET_BAR_MIN_SEGMENTS = 2;
export const BUDGET_BAR_MAX_SEGMENTS = 8;

/**
 * Scene default for the minimum hero width, as a fraction of the bar, whenever the scene has a hero. The SegmentBar
 * component's own default stays off; a scene only opts in through this default (or its own minSliverPx / fraction).
 */
export const BUDGET_BAR_MIN_SLIVER_FRACTION = 0.04;

/** Seconds the hero figure rolls for. */
export const BUDGET_BAR_ROLL_FOR = 0.9;
/** Seconds the finished scene must hold after the bar has settled. */
export const BUDGET_BAR_HOLD = 1;
/** Extra seconds the magnifier callout needs after the hero lands. */
export const BUDGET_BAR_MAGNIFIER_HOLD = 0.55;

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const text = (s: unknown): s is string => typeof s === 'string' && s.trim().length > 0;

const bad = (scene: {id?: unknown}, what: string): never => {
  throw new RangeError(`Scene "${String(scene.id)}" (budgetBar): ${what}`);
};

/** The hero segment's id: `hero` when given, else the segment that uses 'remainder'. Undefined when neither exists. */
export const budgetBarHeroOf = (s: Pick<BudgetBarSceneData, 'hero' | 'segments'>): string | undefined =>
  s.hero ?? (Array.isArray(s.segments) ? s.segments.find((x) => x.value === 'remainder')?.id : undefined);

/** The SegmentBar spec for a scene: hero resolved, and the scene's minimum-sliver default applied when a hero exists. */
export const budgetBarSpec = (s: BudgetBarSceneData): SegmentBarSpec => {
  const hero = budgetBarHeroOf(s);
  return {
    total: s.total,
    segments: s.segments.map((x) => ({id: x.id, label: x.label, value: x.value, tone: x.tone})),
    hero,
    minSliverPx: s.minSliverPx,
    minSliverFraction: s.minSliverFraction ?? (hero === undefined ? undefined : BUDGET_BAR_MIN_SLIVER_FRACTION),
  };
};

/** Absolute seconds (from the composition start) at which each part of the scene enters. */
export interface BudgetBarTimeline {
  title: number;
  card: number;
  rollAt: number;
  rollFor: number;
  barStart: number;
  /** When every segment, hero included, rests at exactly 1. */
  settle: number;
  caption: number;
}

/**
 * Entrance timeline for a scene that starts at `start`. `choreo` spreads the parts out (title, then card, then the
 * roll, then the bar); without it the title and card come in together and the bar starts right after the cut.
 */
export const budgetBarTimeline = (count: number, start = 0, choreo = false): BudgetBarTimeline => {
  const barStart = start + (choreo ? 0.85 : 0.55);
  const settle = segmentSettleTime(barStart, count);
  return {
    title: start + 0.05,
    card: start + (choreo ? 0.3 : 0.15),
    rollAt: start + (choreo ? 0.7 : 0.45),
    rollFor: BUDGET_BAR_ROLL_FOR,
    barStart,
    settle,
    caption: settle + 0.1,
  };
};

/** Shortest duration the scene can have and still hold the result: the bar settles, then the magnifier, then the hold. */
export const budgetBarNeededDuration = (s: Pick<BudgetBarSceneData, 'segments' | 'magnifier' | 'choreo'>): number => {
  const count = Array.isArray(s.segments) ? s.segments.length : 0;
  const tl = budgetBarTimeline(count, 0, s.choreo === true);
  return tl.settle + (s.magnifier ? BUDGET_BAR_MAGNIFIER_HOLD : 0) + BUDGET_BAR_HOLD;
};

/**
 * Throws a RangeError that names the scene and the field. Called from layoutSceneSequence, so bad data fails before
 * any frame renders. The arithmetic rules (total, remainder, negative hero, sum) come from resolveSegmentValues.
 */
export const validateBudgetBar = (scene: SceneDefinition): void => {
  if (scene.type !== 'budgetBar') return;
  const s = scene as BudgetBarSceneData;
  if (!text(s.title)) bad(s, 'title is required');
  const segments = s.segments;
  if (!Array.isArray(segments) || segments.length < BUDGET_BAR_MIN_SEGMENTS || segments.length > BUDGET_BAR_MAX_SEGMENTS) {
    bad(s, `segments needs ${BUDGET_BAR_MIN_SEGMENTS} to ${BUDGET_BAR_MAX_SEGMENTS} entries (got ${Array.isArray(segments) ? segments.length : typeof segments})`);
  }
  const ids = new Set<string>();
  segments.forEach((seg, i) => {
    if (!text(seg?.id)) bad(s, `segments[${i}].id is required`);
    if (ids.has(seg.id)) bad(s, `segments[${i}].id "${seg.id}" is used twice; segment ids must be unique`);
    ids.add(seg.id);
    if (!text(seg.label)) bad(s, `segments[${i}] ("${seg.id}").label is required`);
    if (seg.value !== 'remainder' && !finite(seg.value)) bad(s, `segments[${i}] ("${seg.id}").value must be a finite number or "remainder" (got ${String(seg.value)})`);
  });
  if (s.hero !== undefined && !ids.has(s.hero)) bad(s, `hero "${s.hero}" is not a segment id (${[...ids].join(', ')})`);
  try {
    resolveSegmentValues(budgetBarSpec(s));
  } catch (e) {
    if (e instanceof RangeError) bad(s, e.message.replace(/^SegmentBar /, ''));
    throw e;
  }
  const hero = budgetBarHeroOf(s);
  if (s.minSliverPx !== undefined && (!finite(s.minSliverPx) || s.minSliverPx < 0)) bad(s, `minSliverPx must be a finite number >= 0 (got ${String(s.minSliverPx)})`);
  if (s.minSliverFraction !== undefined && (!finite(s.minSliverFraction) || s.minSliverFraction < 0 || s.minSliverFraction > 1)) {
    bad(s, `minSliverFraction must be a number from 0 to 1 (got ${String(s.minSliverFraction)})`);
  }
  if (s.magnifier !== undefined && typeof s.magnifier !== 'boolean') bad(s, 'magnifier must be true or false');
  if ((s.magnifier || s.minSliverPx !== undefined || s.minSliverFraction !== undefined) && hero === undefined) {
    bad(s, 'magnifier and the minimum sliver need a hero segment (set hero, or give one segment the value "remainder")');
  }
  if (s.totalLabel !== undefined && !text(s.totalLabel)) bad(s, 'totalLabel must be a non-empty string when given');
  const f: unknown = s.format;
  if (f !== undefined && !((typeof f === 'string' && Object.prototype.hasOwnProperty.call(FORMAT_PRESETS, f)) || (typeof f === 'object' && f !== null && !Array.isArray(f)))) {
    bad(s, `format must be a preset name (${Object.keys(FORMAT_PRESETS).join(', ')}) or a format object (got ${JSON.stringify(f)})`);
  }
  if (finite(s.duration)) {
    const needed = budgetBarNeededDuration(s);
    if (s.duration < needed - 1e-9) bad(s, `duration ${s.duration} s is too short; needs at least ${needed.toFixed(2)} s`);
  }
};

/** One rectangle in canvas px. */
export interface BudgetBarRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Everything the template draws, as absolute canvas px inside the title-safe area. */
export interface BudgetBarLayout {
  portrait: boolean;
  /** The whole block (title + card + bar + caption), centred in the title-safe area. */
  left: number;
  top: number;
  width: number;
  height: number;
  gap: number;
  title: BudgetBarRect;
  card: BudgetBarRect & {pad: number; labelFont: number; valueFont: number; subFont: number};
  /** The SegmentBar box: `topRoom` is the magnifier callout above the bar, `barHeight` the bar itself. */
  bar: BudgetBarRect & {topRoom: number; barHeight: number; drawnWidth: number};
  caption: (BudgetBarRect & {fontSize: number}) | null;
  captionText: string | null;
  /** One unit and precision for every figure on screen (the same values SegmentBar sees, so card and legend agree). */
  format: FormatSpec;
  hero: SegmentPlace | undefined;
  places: readonly SegmentPlace[];
  showMagnifier: boolean;
}

/** Rows the chip legend under the bar takes at `width`; the layout keeps room for them so nothing overlaps the caption. */
export const budgetBarLegendRows = (theme: Theme, places: readonly SegmentPlace[], width: number): number => {
  const u = unit(theme);
  const font = segmentBarSizing(false, u).numberPx;
  const gap = space(theme, 4);
  const chip = (p: SegmentPlace): number =>
    textWidthPx(theme, 'body', `${p.label} · ${p.percent}%`, {weight: 'bold', fontPx: font}) * 1.1 + font * 0.55 + space(theme, 3) + 2 * space(theme, 4);
  let rows = 1;
  let x = 0;
  places.forEach((p, i) => {
    const w = chip(p);
    if (i > 0 && x + gap + w > width) {
      rows++;
      x = w;
    } else {
      x += (i > 0 ? gap : 0) + w;
    }
  });
  return rows;
};

/**
 * Fits title, hero card, full-width bar and caption into the title-safe area, at 16:9 and 9:16. Pure; the template and
 * `budgetBarHeroRect` both read it, so a morph target is exactly where the bar draws its hero segment.
 */
export const budgetBarLayout = (theme: Theme, scene: BudgetBarSceneData): BudgetBarLayout => {
  const u = unit(theme);
  const safe = safeRect(theme, 'title');
  const portrait = theme.canvas.height > theme.canvas.width;
  const spec = budgetBarSpec(scene);
  // The bar draws in a box `safe.width` wide; internally it fits its layout so an overflow still ends inside the box.
  const drawnWidth = safe.width;
  const laid = segmentBarLayout(spec, fittedSegmentBarWidth(spec, drawnWidth));
  const hero = laid.places.find((p) => p.isHero);
  const format = consistentFormat(laid.places.map((p) => p.value), scene.format ?? 'int');
  const showMagnifier = !!scene.magnifier && laid.sliverActive && !!hero && !hero.negative;

  const gap = space(theme, 6);
  const pad = space(theme, 6);
  const titleH = (portrait ? 200 : 132) * u;
  const captionFont = 32 * u;
  const captionH = captionFont * 1.3;
  const barHeight = (portrait ? 112 : 120) * u;
  const captionFontPx = theme.type.caption.size * u;
  const topRoom = showMagnifier ? magnifierTopRoom(captionFontPx, space(theme, 2)) : 0;
  const rows = budgetBarLegendRows(theme, laid.places, drawnWidth);
  const chipH = segmentBarSizing(false, u).numberPx * 1.3 + 2 * space(theme, 2);
  const legendH = rows * chipH + (rows - 1) * space(theme, 4);
  const barBlockH = topRoom + barHeight + space(theme, 6) + legendH;
  const captionBlockH = scene.totalLabel ? gap + captionH : 0;
  const cardH = Math.max(280 * u, safe.height - (titleH + 2 * gap + barBlockH + captionBlockH));
  const height = titleH + gap + cardH + gap + barBlockH + captionBlockH;
  const top = safe.top + Math.max(0, (safe.height - height) / 2);

  const bold = metricsForTheme(theme, theme.weights.bold);
  const bigValue = hero ? hero.value : scene.total;
  const digits = formatNumber(bigValue, format).replace(/\d/g, '0');
  const valueFont = numberSize(digits, safe.width - 2 * pad - 2 * space(theme, 2), {min: 56 * u, max: (portrait ? 144 : 132) * u, metrics: bold});
  const labelText = hero ? hero.label : scene.totalLabel ?? 'Total';
  const labelFont = fitText(labelText, {maxWidth: safe.width - 2 * pad, maxFontSize: 40 * u, minFontSize: 32 * u, maxLines: 1, metrics: bold, lineHeight: 1.15}).fontSize;

  const cardY = top + titleH + gap;
  const barY = cardY + cardH + gap;
  const captionY = barY + barBlockH + gap;

  return {
    portrait,
    left: safe.left,
    top,
    width: safe.width,
    height,
    gap,
    title: {x: safe.left, y: top, width: safe.width, height: titleH},
    card: {x: safe.left, y: cardY, width: safe.width, height: cardH, pad, labelFont, valueFont, subFont: 32 * u},
    bar: {x: safe.left, y: barY, width: safe.width, height: barBlockH, topRoom, barHeight, drawnWidth},
    caption: scene.totalLabel ? {x: safe.left, y: captionY, width: safe.width, height: captionH, fontSize: captionFont} : null,
    captionText: scene.totalLabel ?? null,
    format,
    hero,
    places: laid.places,
    showMagnifier,
  };
};

/**
 * The hero segment's rect in canvas px, for `morph {id, fromRect, toRect}`: the bar's real width, height and origin.
 * Undefined when the scene has no hero (nothing to morph to).
 * @example const r = budgetBarHeroRect(theme, scene); // {x, y, width, height} of the hero segment
 */
export const budgetBarHeroRect = (theme: Theme, scene: BudgetBarSceneData): Rect | undefined => {
  const L = budgetBarLayout(theme, scene);
  const spec = budgetBarSpec(scene);
  // Same fit the template (through SegmentBar) applies, so the rect is exactly where the hero segment draws.
  const layoutWidth = fittedSegmentBarWidth(spec, L.bar.drawnWidth);
  return heroSegmentRect(spec, layoutWidth, L.bar.barHeight, {x: L.bar.x, y: L.bar.y + L.bar.topRoom});
};
