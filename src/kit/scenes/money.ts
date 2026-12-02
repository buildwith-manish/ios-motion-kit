/** Pure helpers for the money breakdown ("where money goes"): mapping from old data, validation and the resolved model. */
import {toneColor} from '../dataviz/common';
import {consistentFormat} from '../text/consistentFormat';
import {FORMAT_PRESETS, formatNumber, type FormatSpec} from '../text/format';
import {fitText} from '../text/layout';
import {measureText, metricsForTheme, type FontMetrics} from '../text/metrics';
import {numberSize} from '../text/numberSize';
import {safeRect, space, unit} from '../tokens';
import type {Theme} from '../tokens';
import {rgba} from '../tokens/color';
import {emphasize, iosEase, iosSpring, SPRING, SPRING_PRESETS} from '../motion';
import {idleShift} from './valueShift';
import type {BreakdownSceneData, MoneyBreakdownSceneData, MoneyPart, MoneyStyle, SceneDefinition, WaterfallSceneData} from './types';

export const MONEY_STYLES: readonly MoneyStyle[] = ['waterfall', 'donut', 'stacked'];
export const MIN_MONEY_PARTS = 2;
export const MAX_MONEY_PARTS = 8;

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const text = (s: unknown): s is string => typeof s === 'string' && s.trim().length > 0;

const bad = (scene: {id?: unknown}, what: string): never => {
  throw new RangeError(`Scene "${String(scene.id)}" (breakdown): ${what}`);
};

/** True for data written in the money shape (`total` / `gross`, or parts with `amount`), as opposed to the old percent bar. */
export const isMoneyShape = (s: object): s is MoneyBreakdownSceneData => {
  const o = s as {total?: unknown; gross?: unknown; parts?: unknown};
  return o.total !== undefined || o.gross !== undefined || (Array.isArray(o.parts) && o.parts.some((p) => p !== null && typeof p === 'object' && 'amount' in p));
};

/** Old `breakdown` data in the money shape: the total is the sum of the parts and every part is money that went out. */
export const moneyFromBreakdown = (s: BreakdownSceneData, style: MoneyStyle): MoneyBreakdownSceneData => {
  const {parts, labelMode: _labelMode, style: _style, ...rest} = s;
  return {
    ...rest,
    style,
    total: parts.reduce((sum, p) => sum + p.value, 0),
    parts: parts.map((p) => ({id: p.id, label: p.label, amount: p.value})),
  };
};

/**
 * Old `waterfall` data in the money shape: negative steps become deductions. Positive steps are not parts of the money
 * shape, so they are added to the total (labelled "<start> plus additions"); what is left stays the same number.
 */
export const moneyFromWaterfall = (s: WaterfallSceneData, style: MoneyStyle): MoneyBreakdownSceneData => {
  const {startValue, steps, end, highlight, style: _style, type: _type, ...rest} = s;
  const gains = steps.filter((x) => x.delta > 0);
  const parts = steps.filter((x) => !(x.delta > 0)).map((x) => ({id: x.id, label: x.label, amount: x.delta === 0 ? 0 : -x.delta}));
  return {
    ...rest,
    type: 'breakdown',
    style,
    total: gains.reduce((sum, g) => sum + g.delta, startValue.value),
    totalLabel: gains.length ? `${startValue.label} plus additions` : startValue.label,
    leftLabel: end?.label,
    parts,
    highlight: parts.some((p) => p.id === highlight) ? highlight : undefined,
  };
};

/** The money data a scene asks for, or undefined when it keeps its old look (old data without `style`). */
export const moneySceneOf = (scene: SceneDefinition): MoneyBreakdownSceneData | undefined => {
  if (scene.type === 'breakdown') {
    if (isMoneyShape(scene)) return scene;
    const old = scene as BreakdownSceneData;
    return old.style === undefined ? undefined : moneyFromBreakdown(old, old.style);
  }
  if (scene.type === 'waterfall' && scene.style !== undefined) return moneyFromWaterfall(scene, scene.style);
  return undefined;
};

/** Floating point slack when comparing sums of money. */
const slack = (total: number): number => 1e-9 * Math.max(1, Math.abs(total));

const sumOf = (parts: readonly MoneyPart[], kind: 'deduction' | 'keep'): number => parts.reduce((sum, p) => ((p.kind ?? 'deduction') === kind ? sum + p.amount : sum), 0);

/** Throws a RangeError that names the scene and the field. */
export const validateMoneyData = (s: MoneyBreakdownSceneData): void => {
  if (!text(s.title)) bad(s, 'title is required');
  if (!MONEY_STYLES.includes(s.style)) bad(s, `style must be one of ${MONEY_STYLES.join(', ')} (got ${JSON.stringify(s.style)})`);
  const parts = s.parts;
  if (!Array.isArray(parts) || parts.length < MIN_MONEY_PARTS || parts.length > MAX_MONEY_PARTS) {
    bad(s, `parts needs ${MIN_MONEY_PARTS} to ${MAX_MONEY_PARTS} entries (got ${Array.isArray(parts) ? parts.length : typeof parts})`);
  }
  const ids = new Set<string>();
  parts.forEach((p, i) => {
    if (!text(p?.id)) bad(s, `parts[${i}].id is required`);
    if (ids.has(p.id)) bad(s, `parts[${i}].id "${p.id}" is used twice; part ids must be unique`);
    ids.add(p.id);
    if (!text(p.label)) bad(s, `parts[${i}] ("${p.id}").label is required`);
    if (!finite(p.amount)) bad(s, `parts[${i}] ("${p.id}").amount must be a finite number (got ${String(p.amount)})`);
    if (p.amount < 0) bad(s, `parts[${i}] ("${p.id}").amount must be 0 or more (got ${p.amount}); a deduction is written as a positive amount`);
    if (p.kind !== undefined && p.kind !== 'deduction' && p.kind !== 'keep') bad(s, `parts[${i}] ("${p.id}").kind must be "deduction" or "keep" (got ${JSON.stringify(p.kind)})`);
  });
  if ((s.total === undefined) === (s.gross === undefined)) bad(s, 'give exactly one of total or gross');
  const field = s.total === undefined ? 'gross' : 'total';
  const total = (s.total ?? s.gross) as number;
  if (!finite(total)) bad(s, `${field} must be a finite number (got ${String(total)})`);
  if (total <= 0) bad(s, `${field} must be greater than 0 (got ${total})`);
  const out = sumOf(parts, 'deduction');
  const kept = sumOf(parts, 'keep');
  if (out > total + slack(total)) bad(s, `deductions (${out}) exceed the ${field} (${total}) by ${out - total}`);
  if (kept > total - out + slack(total)) bad(s, `kept parts (${kept}) are more than what is left after deductions (${total - out})`);
  if (s.highlight !== undefined && !ids.has(s.highlight)) bad(s, `highlight "${s.highlight}" is not a part id (${[...ids].join(', ')})`);
  for (const key of ['totalLabel', 'leftLabel'] as const) if (s[key] !== undefined && !text(s[key])) bad(s, `${key} must be a non-empty string when given`);
  if (s.centre !== undefined && s.centre !== 'total' && s.centre !== 'remainder') bad(s, `centre must be "total" or "remainder" (got ${JSON.stringify(s.centre)})`);
  const f: unknown = s.format;
  if (f !== undefined && !((typeof f === 'string' && Object.prototype.hasOwnProperty.call(FORMAT_PRESETS, f)) || (typeof f === 'object' && f !== null && !Array.isArray(f)))) {
    bad(s, `format must be a preset name (${Object.keys(FORMAT_PRESETS).join(', ')}) or a format object (got ${JSON.stringify(f)})`);
  }
};

/** One slice of the total: a part, or the unnamed rest of what is left. */
export interface MoneySegment {
  /** Part id; the rest segment has no part and uses `REST_ID`. */
  id: string;
  label: string;
  amount: number;
  kind: 'deduction' | 'keep' | 'rest';
  /** 0..1 of the total. */
  share: number;
  /** Running value before and after this slice is taken off the total. */
  from: number;
  to: number;
}

export const REST_ID = '$rest';

export interface MoneyModel {
  title: string;
  style: MoneyStyle;
  total: number;
  totalLabel: string;
  /** What is left: the total minus every deduction (kept parts are included). */
  left: number;
  leftLabel: string;
  /** Deductions in data order, then kept parts, then the rest of what is left (when it is not zero). */
  segments: MoneySegment[];
  highlight?: string;
  /** One unit and precision for every figure on screen. */
  spec: FormatSpec;
  centre: 'total' | 'remainder';
}

/** Validated, ordered figures. The three styles all draw this. */
export const moneyModel = (s: MoneyBreakdownSceneData): MoneyModel => {
  validateMoneyData(s);
  const total = (s.total ?? s.gross) as number;
  const clean = (n: number): number => (Math.abs(n) <= slack(total) ? 0 : n);
  const left = clean(total - sumOf(s.parts, 'deduction'));
  const rest = clean(left - sumOf(s.parts, 'keep'));
  const leftLabel = s.leftLabel ?? 'What is left';
  const hasKeep = s.parts.some((p) => p.kind === 'keep');
  const ordered: {id: string; label: string; amount: number; kind: MoneySegment['kind']}[] = [
    ...s.parts.filter((p) => p.kind !== 'keep').map((p) => ({id: p.id, label: p.label, amount: p.amount, kind: 'deduction' as const})),
    ...s.parts.filter((p) => p.kind === 'keep').map((p) => ({id: p.id, label: p.label, amount: p.amount, kind: 'keep' as const})),
    ...(rest > 0 ? [{id: REST_ID, label: hasKeep ? 'Not set aside' : leftLabel, amount: rest, kind: 'rest' as const}] : []),
  ];
  let running = total;
  const segments = ordered.map((x) => {
    const from = running;
    running = clean(running - x.amount);
    return {...x, share: x.amount / total, from, to: running};
  });
  return {
    title: s.title,
    style: s.style,
    total,
    totalLabel: s.totalLabel ?? (s.gross !== undefined ? 'Gross pay' : 'Total'),
    left,
    leftLabel,
    segments,
    highlight: s.highlight,
    spec: consistentFormat([total, left, ...s.parts.map((p) => p.amount)], s.format ?? 'int'),
    centre: s.centre ?? 'total',
  };
};

/** Called from layoutSceneSequence, so bad data fails before any frame renders. Old data without `style` is not checked here. */
export const validateMoney = (scene: SceneDefinition): void => {
  const money = moneySceneOf(scene);
  if (!money) return;
  const model = moneyModel(money);
  const needed = moneyTimeline(moneyListEntries(model).length).end + MONEY_HOLD;
  if (finite(money.duration) && money.duration < needed - 1e-9) bad(money, `duration ${money.duration} s is too short; needs at least ${needed.toFixed(2)} s`);
};

/* ---------- layout (pure, canvas px) ---------- */

/** Largest idle offset, design px; kept free above and below the layout. */
export const MONEY_IDLE_PX = 4;

/** Scale the slow camera push ends at. The layout is that much smaller than the title-safe area, so nothing leaves it. */
export const MONEY_CAMERA_TO = 1.025;

export interface MoneyListLayout {
  /** Rows in the list: waterfall = total + slices + what is left; donut and stacked = slices. */
  rows: number;
  width: number;
  rowH: number;
  rowGap: number;
  colGap: number;
  labelW: number;
  valueW: number;
  labelFont: number;
  labelLines: number;
  valueFont: number;
}

export interface MoneyLayout {
  portrait: boolean;
  /** The block everything sits in, centred in the title-safe area. */
  width: number;
  height: number;
  left: number;
  top: number;
  gap: number;
  pad: number;
  titleH: number;
  cardW: number;
  cardH: number;
  innerW: number;
  innerH: number;
  heroW: number;
  heroH: number;
  heroCaptionFont: number;
  heroFont: number;
  heroSubFont: number;
  list: MoneyListLayout;
  /** donut: ring diameter and thickness (design px for SectorMark) and the centre figure. */
  donut: {size: number; thickness: number; font: number; captionFont: number; stacked: boolean};
  /** stacked: bar height and the space under it. */
  bar: {height: number; gap: number};
}

/** Widest of a set of strings at 1 px. */
const widest = (texts: readonly string[], metrics: FontMetrics): string =>
  texts.reduce((best, t) => (measureText(t, 1, metrics) > measureText(best, 1, metrics) ? t : best), texts[0] ?? '');

/** The figures a list prints, in order. */
export const moneyListEntries = (m: MoneyModel): {id: string; label: string; value: number}[] => {
  const slices = m.segments.map((x) => ({id: x.id, label: x.label, value: x.kind === 'deduction' && x.amount > 0 ? -x.amount : x.amount}));
  if (m.style !== 'waterfall') return slices;
  return [
    {id: TOTAL_ID, label: m.totalLabel, value: m.total},
    ...slices.filter((x) => x.id !== REST_ID),
    {id: LEFT_ID, label: m.leftLabel, value: m.left},
  ];
};

export const TOTAL_ID = '$total';
export const LEFT_ID = '$left';

/**
 * Fits 2 to 8 parts at 16:9 and 9:16. Every label has its own row (or the hero card, or the donut hole), so labels
 * cannot collide; a label that is still too long at 28 px is cut with an ellipsis.
 */
export const moneyLayout = (theme: Theme, m: MoneyModel): MoneyLayout => {
  const u = unit(theme);
  const safe = safeRect(theme, 'title');
  const portrait = theme.canvas.height > theme.canvas.width;
  const width = safe.width / MONEY_CAMERA_TO;
  const height = safe.height / MONEY_CAMERA_TO - 2 * MONEY_IDLE_PX * u;
  const gap = space(theme, 6);
  const pad = space(theme, portrait ? 6 : 8);
  const minFont = 28 * u;
  const bold = metricsForTheme(theme, theme.weights.bold, 'body');
  const titleH = (portrait ? 168 : 120) * u;
  const bodyH = height - titleH - gap;
  const heroW = portrait ? width : 460 * u;
  const heroH = portrait ? 260 * u : bodyH;
  const cardW = portrait ? width : width - heroW - gap;
  const cardH = portrait ? bodyH - heroH - gap : bodyH;
  const innerW = cardW - 2 * pad;
  const innerH = cardH - 2 * pad;

  const entries = moneyListEntries(m);
  const n = entries.length;
  const values = entries.map((e) => formatNumber(e.value, m.spec));

  // Donut: ring beside the list (landscape) or above it (portrait).
  const stackedDonut = portrait;
  const barH = 128 * u;
  const barGap = space(theme, 8);
  /** Portrait: list rows get 64 px while the ring can stay at least 300 px. */
  const donutSize = stackedDonut ? Math.max(300 * u, Math.min(innerW * 0.62, innerH - gap - n * 64 * u)) : Math.min(innerH, innerW * 0.46);
  const listW = m.style === 'donut' && !stackedDonut ? innerW - donutSize - space(theme, 8) : innerW;
  const listH = m.style === 'donut' ? (stackedDonut ? innerH - donutSize - gap : innerH) : m.style === 'stacked' ? innerH - barH - barGap : innerH;
  const rowGap = space(theme, 1);
  const rowH = Math.min(92 * u, (listH - rowGap * (n - 1)) / n);
  const colGap = space(theme, 4);
  const base = Math.max(minFont, Math.min(40 * u, rowH * 0.58));
  const valueMax = listW * 0.3;
  const valueFont = numberSize(widest(values, bold), valueMax, {min: minFont, max: base, metrics: bold});
  // The odometer gives every digit the same width, so size the column from the digit count rather than the glyphs.
  const valueW = Math.min(listW * 0.34, Math.max(...values.map((v) => measureText(v.replace(/\d/g, '0'), valueFont, bold))) * 1.1 + space(theme, 2));
  const swatch = m.style === 'waterfall' ? 0 : base * 0.55 + colGap;
  const labelW = m.style === 'waterfall' ? Math.min(listW * 0.34, 400 * u) : listW - valueW - colGap - swatch;
  const labelLines = rowH >= minFont * 2.2 ? 2 : 1;
  const labelFont = fitText(widest(entries.map((e) => e.label), bold), {maxWidth: labelW, maxFontSize: base, minFontSize: minFont, maxLines: labelLines, maxHeight: Math.max(rowH, minFont * 1.1), lineHeight: 1.1, metrics: bold}).fontSize;
  const list: MoneyListLayout = {rows: n, width: listW, rowH, rowGap, colGap, labelW, valueW, labelFont, labelLines, valueFont};

  const thickness = Math.max(30, Math.min(72, (donutSize / u) * 0.13));
  const hole = donutSize - 2 * thickness * u;
  const centreText = formatNumber(m.total, m.spec);
  const donut = {
    size: donutSize,
    thickness,
    font: numberSize(centreText.replace(/\d/g, '0'), hole * 0.84, {min: minFont, max: 88 * u, metrics: bold}),
    captionFont: minFont,
    stacked: stackedDonut,
  };

  const heroInner = heroW - 2 * pad;
  const heroCaptionFont = fitText(m.leftLabel, {maxWidth: heroInner, maxFontSize: 44 * u, minFontSize: 32 * u, maxLines: portrait ? 1 : 2, metrics: bold, lineHeight: 1.15}).fontSize;
  const heroDigits = [formatNumber(m.total, m.spec), formatNumber(m.left, m.spec)].map((t) => t.replace(/\d/g, '0'));
  const heroFont = numberSize(widest(heroDigits, bold), heroInner * 0.94, {min: 48 * u, max: (portrait ? 108 : 132) * u, metrics: bold});

  return {
    portrait, width, height,
    left: safe.left + (safe.width - width) / 2,
    top: safe.top + (safe.height - height) / 2,
    gap, pad, titleH, cardW, cardH, innerW, innerH, heroW, heroH, heroCaptionFont, heroFont, heroSubFont: 32 * u, list, donut,
    bar: {height: barH, gap: barGap},
  };
};

/* ---------- colours ---------- */

/** Colours for money going out. The accent is left out: in the kit themes it reads the same as the positive (kept) tone. */
const deductionColors = (theme: Theme): readonly string[] => [theme.colors.semantic.warning, theme.colors.semantic.negative, theme.colors.tint.a, theme.colors.tint.b, theme.colors.text.secondary];

/**
 * One theme-derived colour per slice. Deductions take five theme colours in order (a sixth and later one repeats a colour at
 * lower strength); money that stays (kept parts and the rest) is the positive tone, the rest the faintest.
 */
export const moneyColors = (theme: Theme, segments: readonly MoneySegment[]): string[] => {
  let out = 0;
  let kept = 0;
  const tones = deductionColors(theme);
  return segments.map((x) => {
    if (x.kind === 'rest') return rgba(toneColor(theme, 'positive'), 0.5);
    if (x.kind === 'keep') return rgba(toneColor(theme, 'positive'), Math.max(0.65, 1 - 0.18 * kept++));
    const i = out++;
    return rgba(tones[i % tones.length], i < tones.length ? 0.92 : 0.5);
  });
};

/* ---------- motion ---------- */

/** Absolute second each part enters. */
export interface MoneyTimeline {
  items: number[];
  hero: number;
  rollFor: number;
  /** Second the hero number has finished rolling. */
  end: number;
}

export interface MoneyMotion {
  timeline: MoneyTimeline;
  title: number;
  card: number;
  /** One entrance per list entry (and per slice: slices come first in donut and stacked). */
  items: number[];
  highlight: number;
  hero: number;
  pulse: number;
  camera: number;
  idle: {items: number[]; hero: number};
}

export const MONEY_STAGGER = 0.28;
export const MONEY_ROLL_FOR = 0.9;
/** Seconds the finished scene must hold after the hero number lands. */
export const MONEY_HOLD = 1;

export const moneyTimeline = (count: number, start = 0): MoneyTimeline => {
  const items = Array.from({length: count}, (_, i) => start + 0.8 + i * MONEY_STAGGER);
  const hero = (items[count - 1] ?? start + 0.8) + 0.45;
  return {items, hero, rollFor: MONEY_ROLL_FOR, end: hero + MONEY_ROLL_FOR};
};

/** Idle loop [period, offset] in seconds: every entry and the hero have their own. */
export const moneyIdle = (i: number): readonly [number, number] => [3.8 + 0.4 * (i % 5), 0.3 + 0.7 * i];
export const MONEY_HERO_IDLE = [5.2, 1.9] as const;

const clamp01 = (n: number): number => Math.max(0, Math.min(1, n));

/** Every animated value of the scene at one moment, as pure numbers. */
export const moneyMotion = (time: number, start: number, duration: number, m: MoneyModel): MoneyMotion => {
  const timeline = moneyTimeline(moneyListEntries(m).length, start);
  const spring = (at: number, response: number): number => clamp01(iosSpring(time - at, response));
  return {
    timeline,
    title: spring(start + 0.05, SPRING.SMOOTH),
    card: spring(start + 0.25, SPRING.GENTLE),
    // A little bounce: rows drop in and settle. Bars and sectors clamp it to their final size.
    items: timeline.items.map((at) => Math.max(0, iosSpring(time - at, SPRING.GENTLE, {bounce: 0.12}))),
    highlight: spring(timeline.end, SPRING.SMOOTH),
    hero: Math.max(0, iosSpring(time - timeline.hero, SPRING_PRESETS.hero.response, {bounce: SPRING_PRESETS.hero.bounce})),
    pulse: Math.max(0, emphasize(timeline.end).progress(time)),
    camera: 1 + (MONEY_CAMERA_TO - 1) * iosEase(clamp01((time - start) / duration)),
    // Each part starts idling only after it has landed, so nothing jumps.
    idle: {
      items: timeline.items.map((at, i) => idleShift(time, at + 0.7, moneyIdle(i)[0], moneyIdle(i)[1])),
      hero: idleShift(time, timeline.end, MONEY_HERO_IDLE[0], MONEY_HERO_IDLE[1]),
    },
  };
};
