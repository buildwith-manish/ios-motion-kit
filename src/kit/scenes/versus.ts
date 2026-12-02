/** Pure helpers for the versus scene: validation, per-row winners, the overall result, timeline and idle values. No time input except where a function says so. */
import {resolveVerdict, type Verdict} from '../dataviz/verdict';
import {consistentFormat} from '../text/consistentFormat';
import {FORMAT_PRESETS, formatNumber, type FormatPresetName, type FormatSpec} from '../text/format';
import {fitText} from '../text/layout';
import {measureText, metricsForTheme} from '../text/metrics';
import {numberSize} from '../text/numberSize';
import {safeRect, space, unit} from '../tokens';
import type {Theme} from '../tokens';
import {emphasize, iosSpring, SPRING} from '../motion';
import {idleDrift} from '../motion/ios';
import {idleShift} from './valueShift';
import type {SceneDefinition, VersusRow, VersusSceneData} from './types';

export const MIN_VERSUS_ROWS = 3;
export const MAX_VERSUS_ROWS = 8;
/** Seconds the finished scene holds after the overall line lands (enforced for rows scenes). */
export const VERSUS_HOLD = 1;

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const text = (s: unknown): s is string => typeof s === 'string' && s.trim().length > 0;
const direction = (d: unknown): d is 'higher' | 'lower' => d === 'higher' || d === 'lower';
const sameFormat = (x: unknown, y: unknown): boolean => JSON.stringify(x ?? null) === JSON.stringify(y ?? null);

const bad = (scene: {id?: unknown}, what: string): never => {
  throw new RangeError(`Scene "${String(scene.id)}" (versus): ${what}`);
};

const badFormat = (f: unknown): boolean =>
  f !== undefined && !((typeof f === 'string' && Object.prototype.hasOwnProperty.call(FORMAT_PRESETS, f)) || (typeof f === 'object' && f !== null && !Array.isArray(f)));

/** True when the scene carries `rows` (the multi-row comparison); false for the single-metric versus. */
export const isRowsVersus = (s: Pick<VersusSceneData, 'rows'>): boolean => s.rows !== undefined;

/** Throws a RangeError that names the scene and the field. Called from layoutSceneSequence, so bad data fails before any frame renders. */
export const validateVersus = (scene: SceneDefinition): void => {
  if (scene.type !== 'versus') return;
  const s = scene as VersusSceneData;
  if (!text(s.title)) bad(s, 'title is required');
  for (const key of ['a', 'b'] as const) {
    const side = s[key];
    if (typeof side !== 'object' || side === null || !text(side.label)) bad(s, `${key}.label is required`);
    if (side.flag !== undefined && !(typeof side.flag === 'string' && /^\S{1,3}$/.test(side.flag.trim()))) bad(s, `${key}.flag must be 1 to 3 characters (got ${JSON.stringify(side.flag)})`);
    if (side.pin !== undefined && !text(side.pin)) bad(s, `${key}.pin must be a non-empty string when given`);
  }
  if (s.better !== undefined && !direction(s.better)) bad(s, `better must be "higher" or "lower" (got ${JSON.stringify(s.better)})`);
  if (badFormat(s.format)) bad(s, `format must be a preset name (${Object.keys(FORMAT_PRESETS).join(', ')}) or a format object (got ${JSON.stringify(s.format)})`);
  if (s.rows === undefined) {
    if (s.overall !== undefined || s.overallText !== undefined) bad(s, 'overall and overallText need rows');
    if (!finite(s.a.value)) bad(s, `a.value must be a finite number (got ${String(s.a.value)}); give a.value and b.value, or rows`);
    if (!finite(s.b.value)) bad(s, `b.value must be a finite number (got ${String(s.b.value)}); give a.value and b.value, or rows`);
    return;
  }
  const rows = s.rows;
  if (!Array.isArray(rows) || rows.length < MIN_VERSUS_ROWS || rows.length > MAX_VERSUS_ROWS) {
    bad(s, `rows needs ${MIN_VERSUS_ROWS} to ${MAX_VERSUS_ROWS} entries (got ${Array.isArray(rows) ? rows.length : typeof rows})`);
  }
  const ids = new Set<string>();
  rows.forEach((r: VersusRow, i: number) => {
    if (!text(r?.id)) bad(s, `rows[${i}].id is required`);
    if (ids.has(r.id)) bad(s, `rows[${i}].id "${r.id}" is used twice; row ids must be unique`);
    ids.add(r.id);
    if (!text(r.label)) bad(s, `rows[${i}] ("${r.id}").label is required`);
    if (!finite(r.a)) bad(s, `rows[${i}] ("${r.id}").a must be a finite number (got ${String(r.a)})`);
    if (!finite(r.b)) bad(s, `rows[${i}] ("${r.id}").b must be a finite number (got ${String(r.b)})`);
    if (r.better !== undefined && !direction(r.better)) bad(s, `rows[${i}] ("${r.id}").better must be "higher" or "lower" (got ${JSON.stringify(r.better)})`);
    if (badFormat(r.format)) bad(s, `rows[${i}] ("${r.id}").format must be a preset name or a format object (got ${JSON.stringify(r.format)})`);
  });
  if (s.overall !== undefined && s.overall !== 'rows' && s.overall !== 'total') bad(s, `overall must be "rows" or "total" (got ${JSON.stringify(s.overall)})`);
  if (s.overallText !== undefined && !text(s.overallText)) bad(s, 'overallText must be a non-empty string when given');
  if (s.overall === 'total') {
    const first = rows[0];
    rows.forEach((r, i) => {
      if (!sameFormat(r.format ?? s.format, first.format ?? s.format)) bad(s, `overall "total" needs one shared format, but rows[${i}] ("${r.id}") differs from rows[0]`);
      if ((r.better ?? s.better ?? 'higher') !== (first.better ?? s.better ?? 'higher')) bad(s, `overall "total" needs one shared direction (better), but rows[${i}] ("${r.id}") differs from rows[0]`);
    });
  }
  if (finite(s.duration)) {
    const needed = versusTimeline(rows.length).end + VERSUS_HOLD;
    if (s.duration < needed - 1e-9) bad(s, `duration ${s.duration} s is too short for ${rows.length} rows; needs at least ${needed.toFixed(2)} s`);
  }
};

export interface ResolvedRow {
  row: VersusRow;
  verdict: Verdict;
  better: 'higher' | 'lower';
  /** One unit and precision shared by both numbers and the margin of this row. */
  spec: FormatPresetName | FormatSpec;
}

/** Per-row winner. `better` and `format` come from the row, then the scene. Rows are not reordered. */
export const resolveRows = (s: Pick<VersusSceneData, 'rows' | 'better' | 'format'>): ResolvedRow[] =>
  (s.rows ?? []).map((row) => {
    const better = row.better ?? s.better ?? 'higher';
    const verdict = resolveVerdict(row.a, row.b, better);
    return {row, verdict, better, spec: consistentFormat([row.a, row.b], row.format ?? s.format ?? 'int')};
  });

export interface VersusOverall {
  mode: 'rows' | 'total';
  winner: 'a' | 'b' | 'tie';
  /** Rows each side won. */
  aWins: number;
  bWins: number;
  ties: number;
  rows: number;
  /** Total mode only: the sums and the gap between them. */
  aTotal?: number;
  bTotal?: number;
  margin?: number;
  /** Total mode: unit shared by both sums and the gap. */
  spec?: FormatPresetName | FormatSpec;
}

/** The final result: rows won by each side, or (overall "total") the sums. A level count is a tie. */
export const resolveOverall = (s: Pick<VersusSceneData, 'rows' | 'better' | 'format' | 'overall'>): VersusOverall => {
  const resolved = resolveRows(s);
  const aWins = resolved.filter((r) => r.verdict.winner === 'a').length;
  const bWins = resolved.filter((r) => r.verdict.winner === 'b').length;
  const base = {aWins, bWins, ties: resolved.length - aWins - bWins, rows: resolved.length};
  if (s.overall === 'total') {
    const aTotal = resolved.reduce((sum, r) => sum + r.row.a, 0);
    const bTotal = resolved.reduce((sum, r) => sum + r.row.b, 0);
    const v = resolveVerdict(aTotal, bTotal, resolved[0]?.better ?? 'higher');
    return {mode: 'total', winner: v.winner, margin: v.margin, aTotal, bTotal, spec: consistentFormat([aTotal, bTotal, v.margin], s.rows?.[0]?.format ?? s.format ?? 'int'), ...base};
  }
  return {mode: 'rows', winner: aWins === bWins ? 'tie' : aWins > bWins ? 'a' : 'b', ...base};
};

/** The overall line, e.g. "Austin wins 5 of 7 rows". Placeholders of `overallText`: {winner} {wins} {rows} {margin}. */
export const overallLine = (s: Pick<VersusSceneData, 'a' | 'b' | 'overallText' | 'tieText'>, o: VersusOverall): string => {
  if (o.winner === 'tie') return s.tieText ?? (o.mode === 'rows' ? `Level: ${o.aWins} rows each` : 'It is a tie');
  const winner = s[o.winner].label;
  const wins = o.winner === 'a' ? o.aWins : o.bWins;
  const margin = o.margin !== undefined && o.spec ? formatNumber(o.margin, o.spec) : '';
  const template = s.overallText ?? (o.mode === 'total' ? '{winner} wins by {margin}' : '{winner} wins {wins} of {rows} rows');
  return template.replace(/\{winner\}/g, winner).replace(/\{wins\}/g, String(wins)).replace(/\{rows\}/g, String(o.rows)).replace(/\{margin\}/g, margin);
};

/** Absolute second each part enters. `rows[i]` is when row i springs in; its numbers roll from `roll[i]` and the winner is decided at `decided[i]`. */
export interface VersusTimeline {
  sides: number;
  rows: number[];
  roll: number[];
  decided: number[];
  overall: number;
  /** Second the overall line has landed. */
  end: number;
}

export const VERSUS_ROW_STAGGER = 0.3;
export const VERSUS_ROLL_FOR = 0.7;

export const versusTimeline = (rowCount: number, start = 0): VersusTimeline => {
  const rows = Array.from({length: rowCount}, (_, i) => start + 0.8 + i * VERSUS_ROW_STAGGER);
  const roll = rows.map((t) => t + 0.15);
  const decided = roll.map((t) => t + VERSUS_ROLL_FOR);
  const overall = (decided[rowCount - 1] ?? start + 0.8) + 0.35;
  return {sides: start + 0.25, rows, roll, decided, overall, end: overall + 0.7};
};

export {idleShift};

/** Idle parameters per element: [period seconds, offset seconds]. Every row, side and the result get their own. */
export const VERSUS_IDLE = {sideA: [4.2, 0.4], sideB: [4.8, 1.6], overall: [5.4, 2.2]} as const;
export const versusRowIdle = (i: number): readonly [number, number] => [3.6 + 0.45 * (i % 4), 0.3 + 0.8 * i];

/** Sizes and positions for a rows scene, in canvas px. Pure: widths come from the font width tables, never the DOM. */
export interface VersusRowsLayout {
  portrait: boolean;
  gap: number;
  pad: number;
  colGap: number;
  rowGap: number;
  headerGap: number;
  titleH: number;
  /** The rows card. */
  cardW: number;
  cardH: number;
  headerH: number;
  nameFont: number;
  nameLines: number;
  pinFont: number;
  flagSize: number;
  labelW: number;
  valueW: number;
  rowH: number;
  labelFont: number;
  /** 1, or 2 when the row is tall enough for a wrapped label. */
  labelLines: number;
  valueFont: number;
  /** The overall-result card: beside the rows card in landscape, under it in portrait. */
  overallW: number;
  overallH: number;
  overallFont: number;
  overallLines: number;
  /** Height of everything stacked inside the title-safe area. Never more than `safeH`. */
  totalH: number;
  safeH: number;
}

type LayoutScene = Pick<VersusSceneData, 'a' | 'b' | 'rows' | 'better' | 'format' | 'overall' | 'overallText' | 'tieText'>;

const widest = (texts: readonly string[], size: number, metrics: ReturnType<typeof metricsForTheme>, tracking = 0): string =>
  texts.reduce((best, t) => (measureText(t, size, metrics, tracking) > measureText(best, size, metrics, tracking) ? t : best), texts[0] ?? '');

export const MIN_VERSUS_ROW_H = 52;
export const MAX_VERSUS_ROW_H = 112;

/**
 * Fits 3 to 8 rows into the title-safe area at 16:9 and 9:16. The title keeps a fixed block; the header (names, flags,
 * pins) and the overall card are measured; the rows share what is left. Fonts only shrink down to the 28 px text floor
 * (labels stay at 36 px or more while rows are at least 60 px high); a label that is still too long is cut with an ellipsis.
 */
export const versusRowsLayout = (theme: Theme, s: LayoutScene): VersusRowsLayout => {
  const u = unit(theme);
  const safe = safeRect(theme, 'title');
  const portrait = theme.canvas.height > theme.canvas.width;
  const gap = space(theme, 6);
  const pad = space(theme, 6);
  const colGap = space(theme, 3);
  const rowGap = space(theme, 2);
  const headerGap = space(theme, 3);
  const minFont = 28 * u;
  const bold = metricsForTheme(theme, theme.weights.bold, 'body');
  const rows = resolveRows(s);
  const n = Math.max(1, rows.length);
  const titleH = (portrait ? 168 : 120) * u;

  const overallW = portrait ? safe.width : Math.max(420 * u, Math.min(560 * u, safe.width * 0.28));
  const cardW = portrait ? safe.width : safe.width - overallW - gap;
  const inner = cardW - 2 * pad;
  const valueW = portrait ? inner * 0.3 : Math.min(340 * u, inner * 0.26);
  const labelW = inner - 2 * valueW - 2 * colGap;

  const nameFits = [s.a.label, s.b.label].map((t) => fitText(t, {maxWidth: valueW - 2 * space(theme, 2), maxFontSize: 40 * u, minFontSize: minFont, maxLines: 2, metrics: bold, lineHeight: 1.15}));
  const nameFont = Math.min(...nameFits.map((f) => f.fontSize));
  const nameLines = Math.max(...nameFits.map((f) => f.layout.lines.length));
  const flagSize = 64 * u;
  const pinFont = minFont;
  const hasFlag = !!(s.a.flag || s.b.flag);
  const hasPin = !!(s.a.pin || s.b.pin);
  const headerH = (hasFlag ? flagSize + space(theme, 1) : 0) + nameLines * nameFont * 1.15 + (hasPin ? space(theme, 2) + pinFont * 1.15 + 2 * space(theme, 2) : 0);

  const overall = resolveOverall(s);
  const text = overallLine(s, overall);
  const overallFit = fitText(text, {maxWidth: overallW - 2 * pad, maxFontSize: (portrait ? 64 : 60) * u, minFontSize: 36 * u, maxLines: portrait ? 2 : 4, metrics: bold, lineHeight: 1.1});
  const overallH = overallFit.layout.height + 2 * pad;

  const fixed = titleH + gap + 2 * pad + headerH + headerGap + (portrait ? gap + overallH : 0);
  const rowH = Math.min(MAX_VERSUS_ROW_H * u, (safe.height - fixed) / n - rowGap);
  /** Row type is 36 px or more (the label floor) whenever a row is tall enough to hold it. */
  const base = Math.min(52 * u, Math.max(rowH >= 48 * u ? 36 * u : minFont, rowH * 0.5));
  const texts = rows.flatMap((r) => [formatNumber(r.row.a, r.spec), formatNumber(r.row.b, r.spec)]);
  const chipPad = space(theme, 3);
  const valueFont = numberSize(widest(texts, 1, bold, -0.02), valueW - 2 * chipPad, {min: minFont, max: base * 1.1, metrics: bold});
  const longest = widest(rows.map((r) => r.row.label), 1, bold);
  const labelLines = rowH >= 80 * u ? 2 : 1;
  const labelFont = fitText(longest, {maxWidth: labelW - 2 * chipPad, maxFontSize: base, minFontSize: minFont, maxLines: labelLines, maxHeight: rowH - 2 * space(theme, 1), lineHeight: 1.1, metrics: bold}).fontSize;

  const cardH = 2 * pad + headerH + headerGap + n * (rowH + rowGap) - rowGap;
  const totalH = portrait ? titleH + gap + cardH + gap + overallH : titleH + gap + Math.max(cardH, overallH);
  return {portrait, gap, pad, colGap, rowGap, headerGap, titleH, cardW, cardH, headerH, nameFont, nameLines, pinFont, flagSize, labelW, valueW, rowH, labelFont, labelLines, valueFont, overallW, overallH, overallFont: overallFit.fontSize, overallLines: overallFit.layout.lines.length, totalH, safeH: safe.height};
};

/** Every animated value of a rows scene at one moment, as pure numbers (no CSS). Entrances are 0..1 springs; idle values are in [-1, 1]. */
export interface VersusMotion {
  title: number;
  sides: number;
  /** Row i springs in at `tl.rows[i]`, one after the other. */
  rows: number[];
  /** Row i's winner is decided (winner chip fills, loser dims) at `tl.decided[i]`. */
  decided: number[];
  /** The overall card: the hero moment. */
  overall: number;
  /** Short landing bump on top of the overall spring (0 at rest). */
  pulse: number;
  idle: {sideA: number; sideB: number; rows: number[]; overall: number};
  /** Slow camera drift of the whole composition: x and y in design px (multiply by unit), scale around 1 (never above 1.01). */
  drift: {x: number; y: number; scale: number};
}

const clamp01 = (n: number): number => Math.max(0, Math.min(1, n));

export const versusMotion = (time: number, start: number, rowCount: number): VersusMotion => {
  const tl = versusTimeline(rowCount, start);
  const spring = (at: number, response: number): number => clamp01(iosSpring(time - at, response));
  return {
    title: spring(start + 0.05, SPRING.SMOOTH),
    sides: spring(tl.sides, SPRING.SMOOTH),
    rows: tl.rows.map((at) => spring(at, SPRING.SMOOTH)),
    decided: tl.decided.map((at) => spring(at, SPRING.SNAPPY)),
    overall: spring(tl.overall, SPRING.GENTLE),
    pulse: Math.max(0, emphasize(tl.overall).progress(time)),
    // Idle loop: each element has its own period and phase and starts only after its part has landed, so nothing jumps.
    idle: {
      sideA: idleShift(time, tl.sides, VERSUS_IDLE.sideA[0], VERSUS_IDLE.sideA[1]),
      sideB: idleShift(time, tl.sides, VERSUS_IDLE.sideB[0], VERSUS_IDLE.sideB[1]),
      rows: tl.decided.map((at, i) => idleShift(time, at, versusRowIdle(i)[0], versusRowIdle(i)[1])),
      overall: idleShift(time, tl.end, VERSUS_IDLE.overall[0], VERSUS_IDLE.overall[1]),
    },
    drift: {x: 3 * idleDrift(time - start, 18), y: 2 * idleDrift(time - start + 4, 22), scale: 1 + 0.005 * (1 + idleDrift(time - start, 26))},
  };
};
