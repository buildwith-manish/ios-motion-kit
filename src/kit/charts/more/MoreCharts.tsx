import React from 'react';
import type {CSSProperties} from 'react';
import {rgba} from '../../tokens/color';
import {useTheme} from '../../tokens/ThemeProvider';
import {unit, textStyle} from '../../tokens';
import type {Theme} from '../../tokens/types';
import {clamp01, roleFontPx, springProgress, textWidthPx} from '../../dataviz/common';
import {nudge1D} from '../../dataviz/layout';
import {formatNumber, type FormatPresetName, type FormatSpec} from '../../text/format';
import {deltaColor, deltaFill, gainLossMark, styleOf} from '../../styles';
import {linearTicks} from '../scales';
import {arcPath, polar} from '../recipeGeometry';
import {seriesColor} from '../palette';
import {bodyPaint} from '../skinPaint';
import {emphasisFocusAt, emphasisOpacity, emphasisTime, type ChartEmphasis} from '../emphasis';
import {patternFor, skinSpec, validateChartSkin, type ChartSkin} from '../skins';
import {
  bulletLayout, bumpLayout, bumpRanks, calendarLayout, dumbbellLayout, fitLabel, flowBandPath, splitFlowLayout, gaugeGeometry, histogramBins,
  placeScatterLabels, scatterPoints, treemapLayout, valueDomain, type BulletItem, type CalendarDay, type FlowItem, type TreemapItem,
} from './moreGeometry';

type Fmt = FormatPresetName | FormatSpec;
const PCT0: FormatSpec = {preset: 'pct', decimals: 0};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Mon', '', 'Wed', '', 'Fri', '', ''];

export interface MoreBaseProps {
  width?: number;
  height?: number;
  /** Current frame; undefined draws everything settled. */
  frame?: number;
  /** Seconds the reveal begins. */
  start?: number;
  fps?: number;
  response?: number;
  /** Focus steps; items match by id (see MoreChart). */
  emphasis?: ChartEmphasis;
  /** glass (default for these marks), flat, outline, gradient, minimal. */
  skin?: ChartSkin;
  /** Hatch patterns per item so the chart reads in greyscale print. */
  patterns?: boolean;
  theme?: Theme;
  style?: CSSProperties;
}

const useBase = (p: MoreBaseProps) => {
  const ctx = useTheme();
  const theme = p.theme ?? ctx;
  const u = unit(theme);
  const W = p.width ?? 1000;
  const H = p.height ?? 520;
  const fps = p.fps ?? theme.canvas.fps;
  const err = validateChartSkin('MoreChart', 'skin', p.skin);
  if (err) throw new Error(err);
  const skin: ChartSkin = p.skin ?? 'glass';
  const font = roleFontPx(theme, 'caption');
  const col = theme.colors;
  const time = emphasisTime(p.frame, fps);
  const reveal = (delay: number = 0): number => (p.frame === undefined ? 1 : springProgress(p.frame / fps - (p.start ?? 0) - delay, p.response ?? theme.motion.spring.GENTLE));
  const op = (id: string, index: number): number => emphasisOpacity(theme, p.emphasis, time, {id, index});
  const focus = (id: string, index: number): number => (p.emphasis ? emphasisFocusAt(time, p.emphasis, {id, index}) : 0);
  const meas = (t: string, bold: boolean = true): number => textWidthPx(theme, 'caption', t, {weight: bold ? 'bold' : 'regular'});
  const txt = (fill: string, bold: boolean = true): CSSProperties => ({fontFamily: theme.fonts.body, fontSize: font, fontWeight: bold ? theme.weights.bold : theme.weights.regular, fill, fontVariantNumeric: 'tabular-nums'});
  const hair = Math.max(1, 1.5 * u);
  return {theme, u, W, H, fps, skin, font, col, reveal, op, focus, meas, txt, hair, stagger: theme.motion.stagger.tight};
};

const rrect = (x: number, y: number, w: number, h: number, r: number): string => {
  const ww = Math.max(0, w);
  const hh = Math.max(0, h);
  const k = Math.max(0, Math.min(r, ww / 2, hh / 2));
  return `M${x + k} ${y}H${x + ww - k}A${k} ${k} 0 0 1 ${x + ww} ${y + k}V${y + hh - k}A${k} ${k} 0 0 1 ${x + ww - k} ${y + hh}H${x + k}A${k} ${k} 0 0 1 ${x} ${y + hh - k}V${y + k}A${k} ${k} 0 0 1 ${x + k} ${y}Z`;
};

/** A filled path with skin paint (+ optional hatch overlay). `id` must be unique per mark. */
const Body: React.FC<{theme: Theme; d: string; color: string; skin: ChartSkin; id: string; pattern?: ReturnType<typeof patternFor>; horizontal?: boolean; opacity?: number}> = ({theme, d, color, skin, id, pattern, horizontal, opacity = 1}) => {
  const p = bodyPaint(theme, color, skin, id, {pattern, horizontal});
  return (
    <g opacity={opacity}>
      {p.defs.length ? <defs>{p.defs}</defs> : null}
      <path d={d} fill={p.fill} fillOpacity={p.fillOpacity} stroke={p.stroke} strokeWidth={p.strokeWidth} />
      {p.overlay ? <path d={d} fill={p.overlay} /> : null}
    </g>
  );
};

/** Paint for many small shapes (calendar cells, dots) without per-shape defs. `strength` 0..1 scales the fill. */
const tinyPaint = (theme: Theme, color: string, skin: ChartSkin, strength: number = 1): {fill: string; fillOpacity: number; stroke?: string; strokeWidth?: number} => {
  const s = skinSpec(skin);
  const o = s.fill === 'none' ? 0 : s.fillOpacity * strength;
  return s.edgeOpacity > 0 ? {fill: color, fillOpacity: o, stroke: rgba(color, s.edgeOpacity), strokeWidth: Math.max(1, s.edgeWidth * unit(theme))} : {fill: color, fillOpacity: o};
};

const Frame: React.FC<{W: number; H: number; style?: CSSProperties; children: React.ReactNode}> = ({W, H, style, children}) => (
  <div style={{position: 'relative', width: W, height: H, ...style}}>
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>{children}</svg>
  </div>
);

/* ---------------- dumbbell ---------------- */
export interface DumbbellChartProps extends MoreBaseProps {
  items: ReadonlyArray<{label: string; from: number | null; to: number | null}>;
  fromLabel?: string;
  toLabel?: string;
  format?: Fmt;
}

/** Two dots per row joined by a line; the change is written with an arrow and sign (colour is never the only cue). */
export const DumbbellChart: React.FC<DumbbellChartProps> = (props) => {
  const b = useBase(props);
  const {theme, u, font, W, H} = b;
  const fmt = props.format ?? 'int';
  const deltaText = (d: number, missing: boolean): string => (missing ? '' : `${gainLossMark(d).arrow} ${gainLossMark(d).sign}${formatNumber(Math.abs(d), fmt)}`);
  const labelW = Math.min(W * 0.3, Math.max(0, ...props.items.map((i) => b.meas(i.label))));
  const deltaW = Math.max(0, ...props.items.map((i) => b.meas(deltaText(i.to !== null && i.from !== null ? i.to - i.from : 0, i.to === null || i.from === null)))) + 12 * u;
  const top = props.fromLabel || props.toLabel ? font * 2.2 : font * 0.5;
  const area = {x: labelW + 20 * u, y: top, w: Math.max(1, W - labelW - 20 * u - deltaW - 16 * u), h: Math.max(1, H - top - font)};
  const {rows} = dumbbellLayout(props.items, area);
  const head = b.reveal(0);
  const r = Math.max(4, Math.min(8 * u, area.h / Math.max(1, rows.length) / 3));
  return (
    <Frame W={W} H={H} style={props.style}>
      <g opacity={clamp01(head * 3)}>
        {props.fromLabel ? <text x={area.x} y={font} style={b.txt(b.col.text.tertiary, false)}>{props.fromLabel}</text> : null}
        {props.toLabel ? <text x={area.x + area.w} y={font} textAnchor="end" style={b.txt(b.col.text.tertiary, false)}>{props.toLabel}</text> : null}
      </g>
      {rows.map((row) => {
        const p = b.reveal(row.index * b.stagger);
        const color = row.missing ? b.col.text.tertiary : deltaFill(theme, row.delta);
        const xe = row.x0 + (row.x1 - row.x0) * p;
        const sk = tinyPaint(theme, color, b.skin);
        return (
          <g key={row.index} opacity={b.op(row.label, row.index)}>
            <text x={labelW} y={row.y} textAnchor="end" dominantBaseline="central" opacity={clamp01(p * 3)} style={b.txt(b.col.text.secondary)}>{fitLabel(row.label, labelW, (t) => b.meas(t))}</text>
            <line x1={area.x} x2={area.x + area.w} y1={row.y} y2={row.y} stroke={rgba(b.col.text.primary, 0.08)} strokeWidth={b.hair} />
            <line x1={row.x0} y1={row.y} x2={xe} y2={row.y} stroke={color} strokeWidth={Math.max(2, 4 * u * skinSpec(b.skin).lineScale)} strokeLinecap="round" strokeDasharray={props.patterns && row.delta < 0 ? `${6 * u} ${4 * u}` : undefined} />
            <circle cx={row.x0} cy={row.y} r={r * clamp01(p * 6)} fill={b.col.background.base} stroke={b.col.text.tertiary} strokeWidth={Math.max(1.5, 2 * u)} />
            <circle cx={xe} cy={row.y} r={r * clamp01((p - 0.4) * 4)} {...sk} fillOpacity={Math.max(sk.fillOpacity, 0.85)} />
            {deltaText(row.delta, row.missing) ? <text x={W} y={row.y} textAnchor="end" dominantBaseline="central" opacity={clamp01((p - 0.5) * 2)} style={b.txt(deltaColor(theme, row.delta))}>{deltaText(row.delta, row.missing)}</text> : null}
          </g>
        );
      })}
    </Frame>
  );
};

/* ---------------- bump ---------------- */
export interface BumpChartProps extends MoreBaseProps {
  x: ReadonlyArray<string | number>;
  series: ReadonlyArray<{name: string; values: ReadonlyArray<number | null>}>;
}

/** Rank over time: one line per series, rank 1 on top, the rank written in every dot. */
export const BumpChart: React.FC<BumpChartProps> = (props) => {
  const b = useBase(props);
  const {theme, u, font, W, H} = b;
  const ranks = bumpRanks(props.series, props.x.length);
  const first = props.series.map((s, i) => ranks[i].findIndex((v) => v !== null) === 0 ? 1 : 0);
  const left = Math.min(W * 0.26, Math.max(0, ...props.series.map((s, i) => (first[i] ? b.meas(s.name) : 0)))) + 16 * u;
  const right = Math.min(W * 0.26, Math.max(0, ...props.series.map((s) => b.meas(s.name)))) + 16 * u;
  const dotR = Math.max(font * 0.7, 7 * u);
  const top = font * 2.2;
  const area = {x: left + dotR, y: top + dotR, w: Math.max(1, W - left - right - dotR * 2), h: Math.max(1, H - top - dotR * 2 - font * 0.5)};
  const {points} = bumpLayout(ranks, area);
  const head = b.reveal(0);
  const nPer = props.x.length;
  const stepLabel = Math.max(1, Math.ceil(((Math.max(...props.x.map((v) => b.meas(String(v)))) + 12 * u) * Math.max(1, nPer - 1)) / area.w));
  const ends = props.series.map((s, i) => points[i].filter((q): q is NonNullable<typeof q> => q !== null).slice(-1)[0]);
  const ry = nudge1D(ends.map((e) => ({center: e ? e.y : 0, size: font * 1.3})), {min: top, max: H, gap: 2 * u});
  const sw = Math.max(2, 4 * u * skinSpec(b.skin).lineScale);
  return (
    <Frame W={W} H={H} style={props.style}>
      <g opacity={clamp01(head * 3)}>
        {props.x.map((v, k) => (k % stepLabel === 0 ? <text key={k} x={nPer > 1 ? area.x + (area.w * k) / (nPer - 1) : area.x + area.w / 2} y={font} textAnchor="middle" style={b.txt(b.col.text.tertiary, false)}>{String(v)}</text> : null))}
      </g>
      {props.series.map((s, i) => {
        const p = b.reveal(i * b.stagger);
        const color = seriesColor(theme, i);
        const pts = points[i];
        let d = '';
        let pen = false;
        pts.forEach((q, k) => {
          if (!q) { pen = false; return; }
          const prev = pts[k - 1];
          if (pen && prev) { const m = (prev.x + q.x) / 2; d += `C${m} ${prev.y} ${m} ${q.y} ${q.x} ${q.y}`; } else d += `M${q.x} ${q.y}`;
          pen = true;
        });
        const firstPt = pts.find((q) => q !== null);
        return (
          <g key={s.name} opacity={b.op(s.name, i)}>
            {d ? <path d={d} fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={props.patterns ? `${0.04} ${0.015}` : `${p} 2`} opacity={props.patterns ? clamp01(p * 2) : 1} /> : null}
            {pts.map((q, k) => (q ? (
              <g key={k} opacity={clamp01(p * nPer - k * 0.6)}>
                <circle cx={q.x} cy={q.y} r={dotR} fill={b.col.background.base} stroke={color} strokeWidth={Math.max(1.5, 2.5 * u)} />
                <text x={q.x} y={q.y} textAnchor="middle" dominantBaseline="central" style={{...b.txt(b.col.text.primary), fontSize: font * 0.8}}>{q.rank}</text>
              </g>
            ) : null))}
            {firstPt && first[i] ? <text x={firstPt.x - dotR - 8 * u} y={firstPt.y} textAnchor="end" dominantBaseline="central" opacity={clamp01(p * 3)} style={b.txt(b.col.text.secondary)}>{fitLabel(s.name, left - 16 * u, (t) => b.meas(t))}</text> : null}
            {ends[i] ? <text x={ends[i].x + dotR + 8 * u} y={ry[i]} dominantBaseline="central" opacity={clamp01((p - 0.6) * 2.5)} style={b.txt(b.col.text.secondary)}>{fitLabel(s.name, right - 16 * u, (t) => b.meas(t))}</text> : null}
          </g>
        );
      })}
    </Frame>
  );
};

/* ---------------- treemap ---------------- */
export interface TreemapChartProps extends MoreBaseProps {
  data: ReadonlyArray<TreemapItem>;
  format?: Fmt;
}

/** Squarified treemap: area is the value. Labels sit on a scrim pill so text stays readable on every skin. */
export const TreemapChart: React.FC<TreemapChartProps> = (props) => {
  const b = useBase(props);
  const {theme, u, font, W, H} = b;
  const fmt = props.format ?? 'int';
  const gap = Math.max(2, 3 * u);
  const cells = treemapLayout(props.data, {x: 0, y: 0, w: W, h: H});
  return (
    <Frame W={W} H={H} style={props.style}>
      {cells.map((c) => {
        const p = b.reveal(c.index * b.stagger * 0.5);
        const x = c.x + gap / 2;
        const y = c.y + gap / 2;
        const w = Math.max(0, c.w - gap);
        const h = Math.max(0, c.h - gap);
        const color = seriesColor(theme, c.index);
        const room = w - 2 * font * 0.8;
        const name = fitLabel(c.label, room, (t) => b.meas(t));
        const val = formatNumber(c.value, fmt);
        const showName = room > b.meas('W…') && h > font * 2;
        const showVal = showName && h > font * 3.6 && b.meas(val) < room;
        const pillW = Math.min(room + font * 0.6, Math.max(b.meas(name), showVal ? b.meas(val) : 0) + font * 0.9);
        const pillH = showName ? font * (showVal ? 3 : 1.7) : 0;
        return (
          <g key={c.index} opacity={b.op(c.label, c.index) * clamp01(p * 2)} transform={`translate(${x} ${y})`}>
            <Body theme={theme} d={rrect(0, 0, w * p, h * p, Math.min(10 * u, w / 4, h / 4) * skinSpec(b.skin).radiusScale)} color={color} skin={b.skin} id={`tm${c.index}`} pattern={props.patterns ? patternFor(c.index) : undefined} />
            {showName ? (
              <g opacity={clamp01((p - 0.5) * 2)}>
                <rect x={font * 0.5} y={font * 0.5} width={pillW} height={pillH} rx={font * 0.5} fill={rgba(b.col.background.base, 0.72)} />
                <text x={font * 0.95} y={font * 1.35} style={b.txt(b.col.text.primary)}>{name}</text>
                {showVal ? <text x={font * 0.95} y={font * 2.5} style={b.txt(b.col.text.secondary, false)}>{val}</text> : null}
              </g>
            ) : null}
          </g>
        );
      })}
    </Frame>
  );
};

/* ---------------- calendar heatmap ---------------- */
export interface CalendarHeatmapProps extends MoreBaseProps {
  days: ReadonlyArray<CalendarDay>;
  levels?: number;
  format?: Fmt;
}

/** Weeks as columns (Monday first), one accent hue in `levels` steps. Magnitude only: negative values use |value|. */
export const CalendarHeatmap: React.FC<CalendarHeatmapProps> = (props) => {
  const b = useBase(props);
  const {theme, u, font, W, H} = b;
  const levels = props.levels ?? 4;
  const left = b.meas('Wed', false) + 10 * u;
  const top = font * 1.8;
  const bottom = font * 2;
  const gap = Math.max(2, 3 * u);
  const {cells, weeks, cell, max} = calendarLayout(props.days, {x: left, y: top, w: Math.max(1, W - left), h: Math.max(1, H - top - bottom)}, {levels, gap});
  const accent = b.col.accent;
  const sw = cell * 0.22;
  const months = cells.filter((c) => c.weekday === 0 && Number(c.date.slice(8)) <= 7);
  const head = b.reveal(0);
  const legendY = H - font * 0.4;
  const swatch = Math.min(cell, font);
  const legendX = W - (levels + 1) * (swatch + gap) - b.meas('More', false) - 8 * u;
  return (
    <Frame W={W} H={H} style={props.style}>
      <g opacity={clamp01(head * 3)}>
        {WEEKDAYS.map((n, i) => (n ? <text key={i} x={left - 8 * u} y={top + i * (cell + gap) + cell / 2} textAnchor="end" dominantBaseline="central" style={b.txt(b.col.text.tertiary, false)}>{n}</text> : null))}
        {months.map((m) => <text key={m.date} x={m.x} y={top - font * 0.5} style={b.txt(b.col.text.tertiary, false)}>{MONTHS[Number(m.date.slice(5, 7)) - 1]}</text>)}
      </g>
      {cells.map((c) => {
        const p = b.reveal(Math.min(c.week, 24) * b.stagger * 0.25);
        const strength = c.level === 0 ? 0 : 0.25 + 0.75 * (c.level / levels);
        const paint = tinyPaint(theme, accent, b.skin, strength);
        const empty = c.level === 0;
        return (
          <rect key={c.index} x={c.x} y={c.y} width={c.w * p} height={c.h * p} rx={Math.min(sw, 4 * u) * skinSpec(b.skin).radiusScale} opacity={b.op(c.date, c.index)}
            {...(empty ? {fill: rgba(b.col.text.primary, 0.07), fillOpacity: 1} : paint)} />
        );
      })}
      <g opacity={clamp01(head * 3)}>
        <text x={legendX - 8 * u} y={legendY} textAnchor="end" dominantBaseline="central" style={b.txt(b.col.text.tertiary, false)}>Less</text>
        {Array.from({length: levels + 1}, (_, k) => <rect key={k} x={legendX + k * (swatch + gap)} y={legendY - swatch / 2} width={swatch} height={swatch} rx={2 * u} {...(k === 0 ? {fill: rgba(b.col.text.primary, 0.07), fillOpacity: 1} : tinyPaint(theme, accent, b.skin, 0.25 + 0.75 * (k / levels)))} />)}
        <text x={legendX + (levels + 1) * (swatch + gap) + 4 * u} y={legendY} dominantBaseline="central" style={b.txt(b.col.text.tertiary, false)}>More</text>
        {max > 0 && weeks > 0 ? <text x={left} y={legendY} dominantBaseline="central" style={b.txt(b.col.text.tertiary, false)}>{`Max ${formatNumber(max, props.format ?? 'int')}`}</text> : null}
      </g>
    </Frame>
  );
};

/* ---------------- gauge ---------------- */
export interface GaugeChartProps extends MoreBaseProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  target?: number;
  format?: Fmt;
  shape?: 'dial' | 'ring' | 'half';
}

const SWEEP = {dial: 270, ring: 360, half: 180} as const;

/** One value on a dial, ring or half dial, with an optional target tick; the number sits in the middle (tabular). */
export const GaugeChart: React.FC<GaugeChartProps> = (props) => {
  const b = useBase(props);
  const {theme, u, font, W, H} = b;
  const min = props.min ?? 0;
  const max = props.max ?? 100;
  const shape = props.shape ?? 'dial';
  const sweep = SWEEP[shape];
  const g = gaugeGeometry(props.value, min, max, {sweepDeg: sweep});
  const side = Math.min(W, shape === 'half' ? H * 1.7 : H);
  const ro = Math.max(10, side / 2 - font * 1.2);
  const ri = ro * 0.78;
  const cx = W / 2;
  const cy = shape === 'half' ? Math.min(H - font * 2.6, ro + font * 1.2) : H / 2;
  const p = b.reveal(0);
  const endDeg = g.startDeg + (g.valueDeg - g.startDeg) * p;
  const fmt = props.format ?? 'int';
  const op = b.op(props.label, 0);
  const color = b.col.accent;
  const targetDeg = props.target !== undefined ? gaugeGeometry(props.target, min, max, {sweepDeg: sweep}).valueDeg : undefined;
  const big = {...textStyle(theme, 'title'), fill: b.col.text.primary, fontVariantNumeric: 'tabular-nums'} as CSSProperties;
  const status = g.over ? '\u25B2 above max' : g.under ? '\u25BC below min' : props.target !== undefined ? `${gainLossMark(props.value - props.target).arrow} ${formatNumber(Math.abs(props.value - props.target), fmt)} vs target` : '';
  const statusColor = props.target !== undefined && !g.over && !g.under ? deltaColor(theme, props.value - props.target) : b.col.text.secondary;
  return (
    <Frame W={W} H={H} style={props.style}>
      <g opacity={op}>
        <path d={arcPath(cx, cy, ro, ri, g.startDeg, g.endDeg)} fill="none" stroke={rgba(b.col.text.primary, 0.1)} strokeWidth={b.hair} />
        {g.fraction * p > 0.002 ? <Body theme={theme} d={arcPath(cx, cy, ro, ri, g.startDeg, endDeg)} color={color} skin={b.skin} id="gauge" pattern={props.patterns ? patternFor(1) : undefined} /> : null}
        {targetDeg !== undefined ? (() => {
          const a = polar(cx, cy, ri - 6 * u, targetDeg);
          const c2 = polar(cx, cy, ro + 8 * u, targetDeg);
          return <line x1={a.x} y1={a.y} x2={c2.x} y2={c2.y} stroke={b.col.text.primary} strokeWidth={Math.max(2, 3 * u)} strokeLinecap="round" opacity={clamp01(p * 3)} />;
        })() : null}
        {shape !== 'ring' ? (
          <g opacity={clamp01(p * 3)}>
            <text x={polar(cx, cy, (ro + ri) / 2, g.startDeg).x} y={polar(cx, cy, ro, g.startDeg).y + font * 1.4} textAnchor="middle" style={b.txt(b.col.text.tertiary, false)}>{formatNumber(min, fmt)}</text>
            <text x={polar(cx, cy, (ro + ri) / 2, g.endDeg).x} y={polar(cx, cy, ro, g.endDeg).y + font * 1.4} textAnchor="middle" style={b.txt(b.col.text.tertiary, false)}>{formatNumber(max, fmt)}</text>
          </g>
        ) : null}
        <g opacity={clamp01(p * 2)}>
          <text x={cx} y={cy - font * 0.2} textAnchor="middle" dominantBaseline="central" style={big}>{formatNumber(min + (props.value - min) * clamp01(p), fmt)}</text>
          <text x={cx} y={cy + font * 1.6} textAnchor="middle" style={b.txt(b.col.text.secondary)}>{fitLabel(props.label, ri * 1.8, (t) => b.meas(t))}</text>
          {status ? <text x={cx} y={cy + font * 3} textAnchor="middle" style={b.txt(statusColor)}>{status}</text> : null}
        </g>
      </g>
    </Frame>
  );
};

/* ---------------- flow ---------------- */
export interface FlowChartProps extends MoreBaseProps {
  source: string;
  items: ReadonlyArray<FlowItem>;
  format?: Fmt;
}

/** One source split into parts (a paycheck): bands between a source bar and destination bars, labelled with value and share. */
export const FlowChart: React.FC<FlowChartProps> = (props) => {
  const b = useBase(props);
  const {theme, u, font, W, H} = b;
  const fmt = props.format ?? 'int';
  const top = font * 2.4;
  const area = {x: 0, y: top, w: W, h: Math.max(1, H - top)};
  const {bands, total} = splitFlowLayout(props.items, area, {gap: Math.max(4, 8 * u)});
  const texts = bands.map((bd) => `${bd.label}  ${formatNumber(bd.value, fmt)}  ${formatNumber(bd.share, PCT0)}`);
  const labelW = Math.min(W * 0.4, Math.max(0, ...texts.map((t) => b.meas(t))));
  const barW = Math.max(8, 14 * u);
  const x0 = 0;
  const x1 = W - labelW - barW - 14 * u;
  const ly = nudge1D(bands.map((bd) => ({center: (bd.ty0 + bd.ty1) / 2, size: font * 1.4})), {min: top, max: H, gap: 2 * u});
  const head = b.reveal(0);
  return (
    <Frame W={W} H={H} style={props.style}>
      <text x={x0} y={font} opacity={clamp01(head * 3)} style={b.txt(b.col.text.primary)}>{`${fitLabel(props.source, W * 0.5, (t) => b.meas(t))}  ${formatNumber(total, fmt)}`}</text>
      {bands.map((bd, k) => {
        const p = b.reveal(k * b.stagger);
        const color = seriesColor(theme, k);
        const ph = bd.ty1 - bd.ty0;
        return (
          <g key={bd.index} opacity={b.op(bd.label, bd.index)}>
            <Body theme={theme} d={flowBandPath({...bd, ty1: bd.ty0 + (bd.ty1 - bd.ty0) * p}, x0 + barW, x1)} color={color} skin={b.skin} id={`fl${k}`} horizontal pattern={props.patterns ? patternFor(k) : undefined} opacity={clamp01(p * 2) * 0.9} />
            <rect x={x1} y={bd.ty0} width={barW} height={ph * p} rx={Math.min(3 * u, barW / 2)} fill={color} />
            <text x={x1 + barW + 12 * u} y={ly[k]} dominantBaseline="central" opacity={clamp01((p - 0.4) * 2)} style={b.txt(b.col.text.secondary)}>{fitLabel(texts[k], labelW, (t) => b.meas(t))}</text>
          </g>
        );
      })}
      <rect x={x0} y={top} width={barW} height={area.h * clamp01(head * 2)} rx={Math.min(3 * u, barW / 2)} fill={b.col.accent} />
    </Frame>
  );
};

/* ---------------- histogram ---------------- */
export interface HistogramChartProps extends MoreBaseProps {
  values: ReadonlyArray<number | null | undefined>;
  bins?: number;
  range?: readonly [number, number];
  format?: Fmt;
}

/** Counts per equal-width bin. Edge labels are thinned to fit; counts show above bars that are wide enough. */
export const HistogramChart: React.FC<HistogramChartProps> = (props) => {
  const b = useBase(props);
  const {theme, u, font, W, H} = b;
  const fmt = props.format ?? 'int';
  const bins = histogramBins(props.values, {bins: props.bins, range: props.range as [number, number] | undefined});
  const top = font * 1.8;
  const bottom = font * 2;
  const area = {x: 0, y: top, w: W, h: Math.max(1, H - top - bottom)};
  const maxC = Math.max(1, ...bins.map((x) => x.count));
  const slot = bins.length ? area.w / bins.length : 0;
  const gap = Math.min(4 * u, slot * 0.12);
  const edges = bins.length ? [...bins.map((x) => x.from), bins[bins.length - 1].to] : [];
  const edgeText = edges.map((e) => formatNumber(e, fmt));
  const stride = Math.max(1, Math.ceil((Math.max(0, ...edgeText.map((t) => b.meas(t, false))) + 10 * u) / Math.max(1, slot)));
  return (
    <Frame W={W} H={H} style={props.style}>
      <line x1={0} x2={W} y1={area.y + area.h} y2={area.y + area.h} stroke={rgba(b.col.text.primary, 0.18)} strokeWidth={b.hair} />
      {bins.map((bin) => {
        const p = b.reveal(bin.index * b.stagger * 0.5);
        const h = (bin.count / maxC) * (area.h - font * 1.4) * p;
        const x = bin.index * slot + gap / 2;
        const id = `${edgeText[bin.index]}\u2013${edgeText[bin.index + 1]}`;
        const wide = b.meas(String(bin.count)) + 4 < slot - gap;
        const isMax = bin.count === maxC;
        return (
          <g key={bin.index} opacity={b.op(id, bin.index)}>
            {h > 0.5 ? <Body theme={theme} d={rrect(x, area.y + area.h - h, Math.max(0, slot - gap), h, Math.min(6 * u, slot / 3) * skinSpec(b.skin).radiusScale)} color={b.col.accent} skin={b.skin} id={`hi${bin.index}`} pattern={props.patterns ? patternFor(bin.index % 2 ? 2 : 0) : undefined} /> : null}
            {bin.count > 0 && (wide || isMax) ? <text x={x + (slot - gap) / 2} y={area.y + area.h - h - font * 0.5} textAnchor="middle" opacity={clamp01((p - 0.5) * 2)} style={b.txt(b.col.text.secondary)}>{bin.count}</text> : null}
          </g>
        );
      })}
      {edges.map((e, k) => (k % stride === 0 || k === edges.length - 1 ? <text key={k} x={k * slot} y={area.y + area.h + font * 1.5} textAnchor={k === 0 ? 'start' : k === edges.length - 1 ? 'end' : 'middle'} opacity={clamp01(b.reveal(0) * 3)} style={b.txt(b.col.text.tertiary, false)}>{edgeText[k]}</text> : null))}
    </Frame>
  );
};

/* ---------------- bullet ---------------- */
export interface BulletChartProps extends MoreBaseProps {
  items: ReadonlyArray<BulletItem>;
  format?: Fmt;
}

/** Value bar against a target tick, over qualitative range bands. The gap to target is written with an arrow and sign. */
export const BulletChart: React.FC<BulletChartProps> = (props) => {
  const b = useBase(props);
  const {theme, u, font, W, H} = b;
  const fmt = props.format ?? 'int';
  const valText = (i: BulletItem): string => {
    const base = formatNumber(i.value, fmt);
    if (i.target === undefined) return base;
    const d = i.value - i.target;
    return `${base}  ${gainLossMark(d).arrow} ${gainLossMark(d).sign}${formatNumber(Math.abs(d), fmt)}`;
  };
  const labelW = Math.min(W * 0.28, Math.max(0, ...props.items.map((i) => b.meas(i.label))));
  const valW = Math.max(0, ...props.items.map((i) => b.meas(valText(i))));
  const area = {x: labelW + 16 * u, y: 0, w: Math.max(1, W - labelW - valW - 32 * u), h: H};
  const {rows, zeroX} = bulletLayout(props.items, area, {gap: Math.max(6, 14 * u)});
  return (
    <Frame W={W} H={H} style={props.style}>
      {rows.map((r) => {
        const it = props.items[r.index];
        const p = b.reveal(r.index * b.stagger);
        const barH = Math.max(4, r.h * 0.34);
        const cy = r.y + r.h / 2;
        const edges = [area.x, ...r.rangeEdges];
        return (
          <g key={r.index} opacity={b.op(it.label, r.index)}>
            <text x={labelW} y={cy} textAnchor="end" dominantBaseline="central" opacity={clamp01(p * 3)} style={b.txt(b.col.text.secondary)}>{fitLabel(it.label, labelW, (t) => b.meas(t))}</text>
            {r.rangeEdges.length ? edges.slice(0, -1).map((e, k) => <rect key={k} x={e} y={r.y} width={Math.max(0, edges[k + 1] - e)} height={r.h} fill={rgba(b.col.text.primary, 0.05 + 0.04 * (r.rangeEdges.length - k))} opacity={clamp01(p * 2)} />) : <rect x={area.x} y={r.y} width={area.w} height={r.h} fill={rgba(b.col.text.primary, 0.07)} opacity={clamp01(p * 2)} />}
            <Body theme={theme} d={rrect(r.barX, cy - barH / 2, r.barW * p, barH, Math.min(4 * u, barH / 2) * skinSpec(b.skin).radiusScale)} color={b.col.accent} skin={b.skin} id={`bu${r.index}`} pattern={props.patterns ? patternFor(2) : undefined} />
            {r.targetX !== null ? <line x1={r.targetX} x2={r.targetX} y1={r.y + r.h * 0.15} y2={r.y + r.h * 0.85} stroke={b.col.text.primary} strokeWidth={Math.max(2, 3 * u)} strokeLinecap="round" opacity={clamp01((p - 0.4) * 3)} /> : null}
            <text x={W} y={cy} textAnchor="end" dominantBaseline="central" opacity={clamp01((p - 0.4) * 2)} style={b.txt(it.target === undefined ? b.col.text.primary : deltaColor(theme, it.value - it.target))}>{valText(it)}</text>
          </g>
        );
      })}
      <line x1={zeroX} x2={zeroX} y1={0} y2={H} stroke={rgba(b.col.text.primary, 0.18)} strokeWidth={b.hair} opacity={zeroX > area.x + 1 ? 1 : 0} />
    </Frame>
  );
};

/* ---------------- labeled scatter ---------------- */
export interface LabeledScatterProps extends MoreBaseProps {
  items: ReadonlyArray<{label: string; x: number | null; y: number | null; size?: number}>;
  xLabel?: string;
  yLabel?: string;
  format?: Fmt;
  xFormat?: Fmt;
  /** Labels shown without emphasis (the biggest points first). Default 24. */
  maxLabels?: number;
}

/** Scatter where every point is named; labels avoid each other and the dots, extra labels appear when emphasis points at them. */
export const LabeledScatter: React.FC<LabeledScatterProps> = (props) => {
  const b = useBase(props);
  const {theme, u, font, W, H} = b;
  const yFmt = props.format ?? 'int';
  const xFmt = props.xFormat ?? props.format ?? 'int';
  const left = font * 4.2;
  const bottom = font * 3;
  const top = font * 1.2;
  const area = {x: left, y: top, w: Math.max(1, W - left - 12 * u), h: Math.max(1, H - top - bottom)};
  const {points, xDomain, yDomain} = scatterPoints(props.items, area, {rMin: Math.max(3, 5 * u), rMax: Math.max(6, 14 * u)});
  const labels = placeScatterLabels(points, (t) => b.meas(t), font * 1.3, area, {gap: 4 * u, maxLabels: props.maxLabels ?? 24});
  const xt = linearTicks(xDomain[0], xDomain[1], Math.max(2, Math.floor(area.w / (font * 7))));
  const yt = linearTicks(yDomain[0], yDomain[1], Math.max(2, Math.floor(area.h / (font * 3.5))));
  const sx = (v: number): number => area.x + ((v - xDomain[0]) / (xDomain[1] - xDomain[0] || 1)) * area.w;
  const sy = (v: number): number => area.y + area.h - ((v - yDomain[0]) / (yDomain[1] - yDomain[0] || 1)) * area.h;
  const head = b.reveal(0);
  return (
    <Frame W={W} H={H} style={props.style}>
      <g opacity={clamp01(head * 3)}>
        {yt.map((t, k) => <g key={`y${k}`}><line x1={area.x} x2={area.x + area.w} y1={sy(t)} y2={sy(t)} stroke={rgba(b.col.text.primary, t === 0 ? 0.18 : 0.08)} strokeWidth={b.hair} /><text x={area.x - 8 * u} y={sy(t)} textAnchor="end" dominantBaseline="central" style={b.txt(b.col.text.tertiary, false)}>{formatNumber(t, yFmt)}</text></g>)}
        {xt.map((t, k) => {
          const txtX = formatNumber(t, xFmt);
          const half = b.meas(txtX, false) / 2;
          const x = sx(t);
          const anchor = x + half > W ? 'end' : x - half < 0 ? 'start' : 'middle';
          return <text key={`x${k}`} x={anchor === 'end' ? Math.min(x, W) : anchor === 'start' ? Math.max(x, 0) : x} y={area.y + area.h + font * 1.5} textAnchor={anchor} style={b.txt(b.col.text.tertiary, false)}>{txtX}</text>;
        })}
        {props.xLabel ? <text x={area.x + area.w / 2} y={H - font * 0.3} textAnchor="middle" style={b.txt(b.col.text.secondary, false)}>{props.xLabel}</text> : null}
        {props.yLabel ? <text x={area.x} y={font * 0.6} style={b.txt(b.col.text.secondary, false)}>{props.yLabel}</text> : null}
      </g>
      {points.map((pt, k) => {
        const p = b.reveal(k * b.stagger * 0.5);
        const lab = labels[k];
        const paint = tinyPaint(theme, seriesColor(theme, 0), b.skin);
        const focus = b.focus(pt.label, pt.index);
        const lo = lab.hidden ? clamp01(focus) : 1;
        const dotOp = b.op(pt.label, pt.index);
        return (
          <g key={pt.index} opacity={dotOp}>
            <circle cx={pt.px} cy={pt.py} r={pt.r * clamp01(p * 5)} {...paint} fillOpacity={Math.max(paint.fillOpacity, 0.5)} stroke={paint.stroke ?? rgba(seriesColor(theme, 0), 0.9)} strokeWidth={paint.strokeWidth ?? Math.max(1, u)} />
            <text x={lab.anchor === 'start' ? lab.x : lab.anchor === 'end' ? lab.x + lab.w : lab.x + lab.w / 2} y={lab.y + lab.h / 2} textAnchor={lab.anchor} dominantBaseline="central" opacity={clamp01((p - 0.5) * 2) * lo} style={b.txt(b.col.text.secondary)}>{lab.text}</text>
          </g>
        );
      })}
    </Frame>
  );
};

export {valueDomain};
