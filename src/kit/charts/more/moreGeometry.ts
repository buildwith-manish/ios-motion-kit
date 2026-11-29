/** Pure geometry for the extra chart kinds (dumbbell, bump, treemap, calendar, gauge, flow, histogram, bullet, labeled scatter). No React, no theme, deterministic. */
import {nudgeRects} from '../../dataviz/layout';
import {niceDomain} from '../scales';

export interface MoreBox {x: number; y: number; w: number; h: number}
export const finiteNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Label rule: text longer than `maxChars` is cut to maxChars - 1 characters plus an ellipsis; shorter text is untouched; maxChars < 1 gives ''. */
export const truncateLabel = (text: string, maxChars: number): string => {
  const chars = Array.from(text);
  if (maxChars < 1) return '';
  if (chars.length <= maxChars) return text;
  if (maxChars === 1) return '\u2026';
  return `${chars.slice(0, maxChars - 1).join('').trimEnd()}\u2026`;
};

/** Longest prefix of `text` (with an ellipsis when cut) whose measured width is within `maxPx`. `measure` is the theme's text width function. */
export const fitLabel = (text: string, maxPx: number, measure: (s: string) => number): string => {
  if (measure(text) <= maxPx) return text;
  let n = Array.from(text).length - 1;
  while (n > 1 && measure(truncateLabel(text, n)) > maxPx) n--;
  return truncateLabel(text, Math.max(1, n));
};

/** Value domain over the finite values (null / NaN ignored), padded to include `include` (e.g. 0). Empty data gives [0, 1]. */
export const valueDomain = (values: ReadonlyArray<number | null | undefined>, include?: number): [number, number] => {
  const v = values.filter(finiteNum);
  if (include !== undefined) v.push(include);
  if (!v.length) return [0, 1];
  const lo = Math.min(...v);
  const hi = Math.max(...v);
  return lo === hi ? niceDomain(lo - 1, hi + 1) : niceDomain(lo, hi);
};

const map = (v: number, d: [number, number], r: [number, number]): number => (d[1] === d[0] ? (r[0] + r[1]) / 2 : r[0] + ((v - d[0]) / (d[1] - d[0])) * (r[1] - r[0]));

/* ---------- dumbbell ---------- */
export interface DumbbellItem {label: string; from: number | null; to: number | null}
export interface DumbbellRow {index: number; label: string; y: number; x0: number; x1: number; delta: number; missing: boolean}
/** Horizontal dumbbells: one row per item, values on x. A row with a null end is `missing` (drawn as a single dot or not at all). */
export const dumbbellLayout = (items: readonly DumbbellItem[], area: MoreBox): {rows: DumbbellRow[]; domain: [number, number]} => {
  const domain = valueDomain(items.flatMap((i) => [i.from, i.to]));
  const step = items.length ? area.h / items.length : 0;
  const rows = items.map((it, index) => {
    const a = finiteNum(it.from) ? it.from : null;
    const b = finiteNum(it.to) ? it.to : null;
    const x0 = map(a ?? b ?? 0, domain, [area.x, area.x + area.w]);
    const x1 = map(b ?? a ?? 0, domain, [area.x, area.x + area.w]);
    return {index, label: it.label, y: area.y + step * (index + 0.5), x0, x1, delta: a === null || b === null ? 0 : b - a, missing: a === null || b === null};
  });
  return {rows, domain};
};

/* ---------- bump (rank over time) ---------- */
export interface BumpSeries {name: string; /** value per period; ranks are computed per period (highest value = rank 1) */ values: ReadonlyArray<number | null>}
/** Rank 1..n per period, highest value first, ties broken by series order; null when the value is missing. */
export const bumpRanks = (series: readonly BumpSeries[], periods: number): (number | null)[][] => {
  const out: (number | null)[][] = series.map(() => new Array<number | null>(periods).fill(null));
  for (let p = 0; p < periods; p++) {
    const order = series.map((s, i) => ({i, v: s.values[p]})).filter((o): o is {i: number; v: number} => finiteNum(o.v)).sort((a, b) => b.v - a.v || a.i - b.i);
    order.forEach((o, k) => { out[o.i][p] = k + 1; });
  }
  return out;
};
export interface BumpPoint {x: number; y: number; rank: number}
/** Pixel points per series (null ranks leave a gap). 10+ series stay inside `area`: the row pitch shrinks, never the area. */
export const bumpLayout = (ranks: (number | null)[][], area: MoreBox): {points: (BumpPoint | null)[][]; maxRank: number} => {
  const periods = ranks[0]?.length ?? 0;
  const maxRank = Math.max(1, ...ranks.flat().filter(finiteNum));
  const pitch = maxRank > 1 ? area.h / (maxRank - 1) : 0;
  const points = ranks.map((r) => r.map((rank, p) => (rank === null ? null : {x: periods > 1 ? area.x + (area.w * p) / (periods - 1) : area.x + area.w / 2, y: maxRank > 1 ? area.y + pitch * (rank - 1) : area.y + area.h / 2, rank})));
  return {points, maxRank};
};

/* ---------- treemap (squarified) ---------- */
export interface TreemapItem {label: string; value: number}
export interface TreemapCell extends MoreBox {index: number; label: string; value: number; share: number}
/** Squarified treemap (Bruls et al). Items <= 0 or non-finite get no cell. Cells tile `area` exactly (areas proportional to value), sorted by value descending; input index is kept. */
export const treemapLayout = (items: readonly TreemapItem[], area: MoreBox): TreemapCell[] => {
  const live = items.map((it, index) => ({...it, index})).filter((it) => finiteNum(it.value) && it.value > 0).sort((a, b) => b.value - a.value || a.index - b.index);
  const total = live.reduce((m, it) => m + it.value, 0);
  if (!live.length || total <= 0 || area.w <= 0 || area.h <= 0) return [];
  const scale = (area.w * area.h) / total;
  const out: TreemapCell[] = [];
  let rect = {...area};
  let row: typeof live = [];
  const worst = (r: typeof live, side: number): number => {
    const s = r.reduce((m, it) => m + it.value * scale, 0);
    const mx = Math.max(...r.map((it) => it.value * scale));
    const mn = Math.min(...r.map((it) => it.value * scale));
    return Math.max((side * side * mx) / (s * s), (s * s) / (side * side * mn));
  };
  const place = (r: typeof live): void => {
    const s = r.reduce((m, it) => m + it.value * scale, 0);
    const horizontal = rect.w >= rect.h; // lay the row along the short side
    const side = horizontal ? rect.h : rect.w;
    const thick = side > 0 ? s / side : 0;
    let off = 0;
    r.forEach((it) => {
      const len = s > 0 ? (it.value * scale) / thick : 0;
      const cell = horizontal ? {x: rect.x, y: rect.y + off, w: thick, h: len} : {x: rect.x + off, y: rect.y, w: len, h: thick};
      out.push({...cell, index: it.index, label: it.label, value: it.value, share: it.value / total});
      off += len;
    });
    rect = horizontal ? {x: rect.x + thick, y: rect.y, w: rect.w - thick, h: rect.h} : {x: rect.x, y: rect.y + thick, w: rect.w, h: rect.h - thick};
  };
  for (const it of live) {
    const side = Math.min(rect.w, rect.h);
    if (row.length === 0 || worst([...row, it], side) <= worst(row, side)) row.push(it);
    else { place(row); row = [it]; }
  }
  if (row.length) place(row);
  return out.sort((a, b) => a.index - b.index);
};

/* ---------- calendar heatmap ---------- */
const DAY = 86400000;
/** UTC midnight ms of an ISO date "YYYY-MM-DD"; NaN when malformed or not a real day. */
export const isoDayMs = (iso: string): number => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return NaN;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const d = new Date(t);
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? t : NaN;
};
export interface CalendarDay {date: string; value: number | null}
export interface CalendarCell extends MoreBox {index: number; date: string; week: number; weekday: number; level: number; value: number | null}
/** GitHub-style grid: columns are weeks (starting Monday), rows are weekdays Mon..Sun. `level` is 0..levels (0 = no data or lowest bucket when value is 0), square cells fitted into `area`. */
export const calendarLayout = (days: readonly CalendarDay[], area: MoreBox, o: {levels?: number; gap?: number} = {}): {cells: CalendarCell[]; weeks: number; cell: number; max: number} => {
  const levels = Math.max(1, o.levels ?? 4);
  const valid = days.map((d, index) => ({...d, index, t: isoDayMs(d.date)})).filter((d) => Number.isFinite(d.t));
  if (!valid.length) return {cells: [], weeks: 0, cell: 0, max: 0};
  const first = Math.min(...valid.map((d) => d.t));
  const wd = (t: number): number => (new Date(t).getUTCDay() + 6) % 7;
  const gridStart = first - wd(first) * DAY;
  const weeks = Math.floor((Math.max(...valid.map((d) => d.t)) - gridStart) / (7 * DAY)) + 1;
  const gap = o.gap ?? 0;
  const cell = Math.max(0, Math.min((area.w - gap * (weeks - 1)) / weeks, (area.h - gap * 6) / 7));
  const vals = valid.map((d) => d.value).filter(finiteNum);
  const max = vals.length ? Math.max(...vals.map((v) => Math.abs(v))) : 0;
  const cells = valid.map((d) => {
    const week = Math.floor((d.t - gridStart) / (7 * DAY));
    const weekday = wd(d.t);
    const level = !finiteNum(d.value) || max === 0 ? 0 : Math.min(levels, Math.max(d.value === 0 ? 0 : 1, Math.ceil((Math.abs(d.value) / max) * levels)));
    return {index: d.index, date: d.date, week, weekday, level, value: finiteNum(d.value) ? d.value : null, x: area.x + week * (cell + gap), y: area.y + weekday * (cell + gap), w: cell, h: cell};
  });
  return {cells, weeks, cell, max};
};

/* ---------- gauge / progress ---------- */
export interface GaugeGeom {fraction: number; startDeg: number; endDeg: number; valueDeg: number; over: boolean; under: boolean}
/** Gauge sweep. `sweepDeg` 270 (default) is a dial, 360 a ring, 180 a half dial. value is clamped to [min, max]; `over` / `under` report clamping so the label can say so. min === max or non-finite input gives fraction 0. */
export const gaugeGeometry = (value: number, min: number, max: number, o: {sweepDeg?: number} = {}): GaugeGeom => {
  const sweep = o.sweepDeg ?? 270;
  const ok = finiteNum(value) && finiteNum(min) && finiteNum(max) && max !== min;
  const raw = ok ? (value - min) / (max - min) : 0;
  const fraction = Math.min(1, Math.max(0, raw));
  const startDeg = sweep >= 360 ? 0 : -sweep / 2;
  return {fraction, startDeg, endDeg: startDeg + sweep, valueDeg: startDeg + sweep * fraction, over: ok && raw > 1, under: ok && raw < 0};
};

/* ---------- flow (one-level sankey, paycheck style) ---------- */
export interface FlowItem {label: string; value: number}
export interface FlowBand {index: number; label: string; value: number; share: number; y0: number; y1: number; ty0: number; ty1: number}
/** One source bar on the left split into destination bars on the right. Values <= 0 are dropped; the source total is the sum of the kept values. Destination bars have `gap` px between them; the source bar is gapless. Bands run between matching spans. */
export const splitFlowLayout = (items: readonly FlowItem[], area: MoreBox, o: {gap?: number} = {}): {bands: FlowBand[]; total: number} => {
  const live = items.map((it, index) => ({...it, index})).filter((it) => finiteNum(it.value) && it.value > 0);
  const total = live.reduce((m, it) => m + it.value, 0);
  if (!live.length) return {bands: [], total: 0};
  const gap = Math.min(o.gap ?? 0, live.length > 1 ? area.h / (live.length * 2) : 0);
  const room = area.h - gap * (live.length - 1);
  let sy = area.y;
  let ty = area.y;
  const bands = live.map((it) => {
    const h = (it.value / total) * room;
    const sh = (it.value / total) * area.h;
    const band = {index: it.index, label: it.label, value: it.value, share: it.value / total, y0: sy, y1: sy + sh, ty0: ty, ty1: ty + h};
    sy += sh;
    ty += h + gap;
    return band;
  });
  return {bands, total};
};
/** SVG path of a band between x0 and x1 (cubic curves). */
export const flowBandPath = (b: FlowBand, x0: number, x1: number): string => {
  const m = (x0 + x1) / 2;
  const f = (n: number): string => n.toFixed(2);
  return `M${f(x0)} ${f(b.y0)}C${f(m)} ${f(b.y0)} ${f(m)} ${f(b.ty0)} ${f(x1)} ${f(b.ty0)}L${f(x1)} ${f(b.ty1)}C${f(m)} ${f(b.ty1)} ${f(m)} ${f(b.y1)} ${f(x0)} ${f(b.y1)}Z`;
};

/* ---------- histogram ---------- */
export interface HistBin {index: number; from: number; to: number; count: number; label?: string}
/** Equal-width bins over [min, max] of the finite values (or `range`). The last bin includes its upper edge. Empty data gives []; a single value gives one bin; non-finite values are ignored. */
export const histogramBins = (values: ReadonlyArray<number | null | undefined>, o: {bins?: number; range?: [number, number]} = {}): HistBin[] => {
  const v = values.filter(finiteNum);
  if (!v.length && !o.range) return [];
  const lo = o.range ? o.range[0] : Math.min(...v);
  let hi = o.range ? o.range[1] : Math.max(...v);
  if (hi <= lo) hi = lo + 1;
  const n = Math.max(1, Math.round(o.bins ?? Math.min(20, Math.max(1, Math.ceil(Math.sqrt(v.length))))));
  const w = (hi - lo) / n;
  const bins: HistBin[] = Array.from({length: n}, (_, index) => ({index, from: lo + w * index, to: lo + w * (index + 1), count: 0}));
  v.forEach((x) => {
    if (x < lo || x > hi) return;
    bins[Math.min(n - 1, Math.floor((x - lo) / w))].count++;
  });
  return bins;
};

/* ---------- bullet ---------- */
export interface BulletItem {label: string; value: number; target?: number; /** ascending range edges, e.g. poor / ok / good upper bounds */ ranges?: readonly number[]}
export interface BulletGeom {index: number; label: string; y: number; h: number; barX: number; barW: number; targetX: number | null; rangeEdges: number[]; delta: number | null}
/** Bullet rows: a range band, a value bar from the domain start and a target tick. Negative values draw leftwards from 0 when the domain includes it. */
export const bulletLayout = (items: readonly BulletItem[], area: MoreBox, o: {gap?: number} = {}): {rows: BulletGeom[]; domain: [number, number]; zeroX: number} => {
  const domain = valueDomain(items.flatMap((i) => [i.value, i.target, ...(i.ranges ?? [])]), 0);
  const gap = o.gap ?? 0;
  const h = items.length ? (area.h - gap * (items.length - 1)) / items.length : 0;
  const sx = (v: number): number => map(v, domain, [area.x, area.x + area.w]);
  const zeroX = sx(0);
  const rows = items.map((it, index) => {
    const x = sx(finiteNum(it.value) ? it.value : 0);
    return {index, label: it.label, y: area.y + index * (h + gap), h, barX: Math.min(zeroX, x), barW: Math.abs(x - zeroX), targetX: finiteNum(it.target) ? sx(it.target) : null, rangeEdges: [...(it.ranges ?? [])].filter(finiteNum).sort((a, b) => a - b).map(sx), delta: finiteNum(it.target) && finiteNum(it.value) ? it.value - it.target : null};
  });
  return {rows, domain, zeroX};
};

/* ---------- labeled scatter ---------- */
export interface ScatterItem {label: string; x: number | null; y: number | null; size?: number}
export interface ScatterPoint {index: number; label: string; px: number; py: number; r: number}
export interface ScatterLabel extends MoreBox {index: number; text: string; anchor: 'start' | 'end' | 'middle'; hidden: boolean}
/** Points scaled into `area` (null / non-finite coordinates are skipped). `size` maps to radius between rMin and rMax by sqrt(area). */
export const scatterPoints = (items: readonly ScatterItem[], area: MoreBox, o: {rMin: number; rMax: number}): {points: ScatterPoint[]; xDomain: [number, number]; yDomain: [number, number]} => {
  const ok = items.map((it, index) => ({it, index})).filter(({it}) => finiteNum(it.x) && finiteNum(it.y));
  const xDomain = valueDomain(ok.map(({it}) => it.x));
  const yDomain = valueDomain(ok.map(({it}) => it.y));
  const sizes = ok.map(({it}) => (finiteNum(it.size) && it.size > 0 ? it.size : 0));
  const sMax = Math.max(0, ...sizes);
  const points = ok.map(({it, index}, k) => ({index, label: it.label, px: map(it.x as number, xDomain, [area.x, area.x + area.w]), py: map(it.y as number, yDomain, [area.y + area.h, area.y]), r: sMax > 0 && sizes[k] > 0 ? o.rMin + (o.rMax - o.rMin) * Math.sqrt(sizes[k] / sMax) : o.rMin}));
  return {points, xDomain, yDomain};
};
/**
 * Label placement without collisions. Each label first tries 4 slots around its point (right, left, above, below), the first that
 * clears every already-placed label and every point wins; if none does, the least-overlapping slot is nudged apart (nudgeRects) inside `area`.
 * Labels still overlapping after the nudge and listed past `maxLabels` are `hidden` (rule: dense data never prints overlapping text).
 * Order of placement is by point size (largest first), then by input order, so output is stable.
 */
export const placeScatterLabels = (points: readonly ScatterPoint[], widthOf: (text: string) => number, lineH: number, area: MoreBox, o: {gap?: number; maxLabels?: number} = {}): ScatterLabel[] => {
  const gap = o.gap ?? 4;
  const hit = (a: MoreBox, b: MoreBox): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const inside = (b: MoreBox): boolean => b.x >= area.x && b.y >= area.y && b.x + b.w <= area.x + area.w && b.y + b.h <= area.y + area.h;
  const dots: MoreBox[] = points.map((p) => ({x: p.px - p.r, y: p.py - p.r, w: p.r * 2, h: p.r * 2}));
  const order = points.map((_, i) => i).sort((a, b) => points[b].r - points[a].r || a - b);
  const placed: MoreBox[] = [];
  const out: ScatterLabel[] = new Array<ScatterLabel>(points.length);
  const max = o.maxLabels ?? points.length;
  order.forEach((i, rank) => {
    const p = points[i];
    const w = widthOf(p.label);
    const slots: Array<{box: MoreBox; anchor: ScatterLabel['anchor']}> = [
      {box: {x: p.px + p.r + gap, y: p.py - lineH / 2, w, h: lineH}, anchor: 'start'},
      {box: {x: p.px - p.r - gap - w, y: p.py - lineH / 2, w, h: lineH}, anchor: 'end'},
      {box: {x: p.px - w / 2, y: p.py - p.r - gap - lineH, w, h: lineH}, anchor: 'middle'},
      {box: {x: p.px - w / 2, y: p.py + p.r + gap, w, h: lineH}, anchor: 'middle'},
    ];
    const free = slots.find((s) => inside(s.box) && !placed.some((q) => hit(s.box, q)) && !dots.some((d, k) => k !== i && hit(s.box, d)));
    const chosen = free ?? slots[0];
    placed.push(chosen.box);
    out[i] = {index: p.index, text: p.label, anchor: chosen.anchor, hidden: rank >= max, ...chosen.box};
  });
  const movable = out.filter((l) => !l.hidden);
  const fixed = dots.map((d) => ({...d, fixed: true}));
  const nudged = nudgeRects([...movable.map((l) => ({x: l.x, y: l.y, w: l.w, h: l.h})), ...fixed], {gap: 2, bounds: area, iterations: 40});
  movable.forEach((l, k) => { l.x = nudged[k].x; l.y = nudged[k].y; });
  return out;
};
