import React from 'react';
import {unit} from '../tokens/helpers';
import {rgba} from '../tokens/color';
import {clamp01, roleFontPx, toneColor, type Tone} from '../dataviz/common';
import {formatNumber} from '../text/format';
import {numberSize} from '../text/numberSize';
import {nudge1D} from '../dataviz/layout';
import {isMissing} from './stack';
import {barPath, barRects, endLabelText, growRect, lineSegments, prefixSamples, scrubGeometry, seriesPoints, type LineSegment} from './geometry';
import {chartReveal, markOpacity, useChart} from './Chart';
import type {ChartEmphasis} from './emphasis';
import {seriesColor} from './palette';
import {bodyPaint} from './skinPaint';
import {skinSpec, skinThickness, patternFor, type ChartSkin} from './skins';

const DASHES: readonly (string | undefined)[] = [undefined, '12 8', '3 8', '14 8 3 8'];
const dashFor = (k: number): string | undefined => DASHES[((k % DASHES.length) + DASHES.length) % DASHES.length];

const pathOf = (pts: ReadonlyArray<{x: number; y: number}>): string => pts.map((q, k) => `${k === 0 ? 'M' : 'L'}${q.x.toFixed(2)} ${q.y.toFixed(2)}`).join('');

/** Draws segments one after another up to arc length `len`. */
const drawnPath = (segs: LineSegment[], len: number): {d: string; head: {x: number; y: number} | null} => {
  let left = len;
  let d = '';
  let head: {x: number; y: number} | null = null;
  for (const seg of segs) {
    if (left < 0) break;
    const part = prefixSamples(seg, left);
    if (part.length > 1) d += pathOf(part);
    head = part[part.length - 1] ?? head;
    left -= seg.total;
  }
  return {d, head};
};

export interface LineMarkProps {
  curve?: 'smooth' | 'linear';
  /** Design px, scaled by the theme. Default 5. */
  stroke?: number;
  /** Dot on every data point. */
  dots?: boolean;
  /** Series name + last value at the end of each line (needs `endLabels` on <Chart> to reserve room). */
  endLabels?: boolean;
  /** Seconds between series reveals. Default 0.12. */
  stagger?: number;
  /** Which series to draw. Default all. */
  only?: readonly number[];
  /** Overrides the chart's emphasis for this mark. */
  emphasis?: ChartEmphasis;
  /** Overrides the chart's skin for this mark. */
  skin?: ChartSkin;
}

/** Multi-series line, drawn on along its arc with a head dot. Missing values break the line. */
export const LineMark: React.FC<LineMarkProps> = ({curve = 'smooth', stroke = 5, dots = false, endLabels = false, stagger = 0.12, only, emphasis, skin: ownSkin}) => {
  const c = useChart();
  const {theme, spec, layout} = c;
  const u = unit(theme);
  const skin = ownSkin ?? c.skin;
  const sw = stroke * u * (skin ? skinSpec(skin).lineScale : 1);
  const font = roleFontPx(theme, 'caption');
  const labels: Array<{k: number; x: number; y: number; color: string; o: number}> = [];
  const els = spec.series.map((s, k) => {
    if (only && !only.includes(k)) return null;
    const color = seriesColor(theme, k, s.tone);
    const pts = seriesPoints(layout, s.values);
    const segs = lineSegments(pts, curve);
    const total = segs.reduce((m, g) => m + g.total, 0);
    const p = chartReveal(c, stagger * k);
    const {d, head} = drawnPath(segs, p * total);
    const fade = clamp01(p * 8);
    if (endLabels) {
      const last = pts.length ? [...pts].reverse().find((q) => q) : undefined;
      if (last) labels.push({k, x: last.x + 10 * u, y: last.y, color, o: clamp01((p - 0.6) / 0.4) * markOpacity(c, {series: k, seriesName: s.name}, emphasis)});
    }
    const mo = markOpacity(c, {series: k, seriesName: s.name}, emphasis);
    return (
      <g key={`l${k}`} opacity={mo}>
        {d ? <path d={d} fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={c.patterns ? dashFor(k) : undefined} /> : null}
        {dots ? segs.flatMap((g, gi) => g.points.map((q, qi) => <circle key={`d${gi}-${qi}`} cx={q.x} cy={q.y} r={sw * 0.7} fill={color} opacity={head && p >= 1 ? 1 : 0} />)) : null}
        {head ? <circle cx={head.x} cy={head.y} r={sw * 1.1 * fade} fill={color} stroke={theme.colors.background.base} strokeWidth={Math.max(2, sw * 0.45) * fade} /> : null}
      </g>
    );
  });
  let lab: React.ReactNode = null;
  if (labels.length) {
    const ys = nudge1D(labels.map((l) => ({center: l.y, size: font * 1.3})), {gap: 2 * u, min: layout.plot.y, max: layout.plot.y + layout.plot.h});
    lab = labels.map((l, i) => {
      const s = spec.series[l.k];
      return (
        <text key={`e${l.k}`} x={l.x} y={ys[i]} dominantBaseline="central" opacity={l.o} style={{fontFamily: theme.fonts.body, fontSize: font, fontWeight: theme.weights.bold, fill: l.color, fontVariantNumeric: 'tabular-nums'}}>
          {endLabelText(spec, s)}
        </text>
      );
    });
  }
  return <g>{els}{lab}</g>;
};

export interface AreaMarkProps {
  curve?: 'smooth' | 'linear';
  /** Top-edge opacity of the fill gradient. Default 0.35. */
  opacity?: number;
  /** Also stroke the top edge. Default true. */
  outline?: boolean;
  stagger?: number;
  /** Soft blurred glow traced along the top edge, under the outline (theme series colour, contrast-safe opacity). Default false. */
  glow?: boolean;
  /** Glow blur radius, design px. Default 14. */
  glowBlur?: number;
  /** Overrides the chart's emphasis for this mark. */
  emphasis?: ChartEmphasis;
  /** Overrides the chart's skin for this mark. */
  skin?: ChartSkin;
}

/** Area fill under each series; with `stacked` on <Chart>, bands between stacked edges. Reveals left to right. Gaps break the fill. */
export const AreaMark: React.FC<AreaMarkProps> = ({curve = 'smooth', opacity = 0.35, outline = true, stagger = 0.12, glow = false, glowBlur = 14, emphasis, skin: ownSkin}) => {
  const c = useChart();
  const {theme, spec, layout} = c;
  const u = unit(theme);
  const {plot} = layout;
  const skin = ownSkin ?? c.skin;
  const sk = skin ? skinSpec(skin) : undefined;
  if (sk) { opacity = sk.areaOpacity; if (sk.area === 'none') outline = true; }
  const defs: React.ReactNode[] = [];
  const els = spec.series.map((s, k) => {
    const color = seriesColor(theme, k, s.tone);
    const top = spec.stacked && layout.stack ? s.values.map((v, i) => (isMissing(v) ? null : layout.point(i, layout.stack![k][i].y1))) : seriesPoints(layout, s.values);
    const bottom = spec.stacked && layout.stack ? s.values.map((v, i) => (isMissing(v) ? null : layout.point(i, layout.stack![k][i].y0))) : s.values.map((v, i) => (isMissing(v) ? null : layout.point(i, Math.min(Math.max(0, layout.value.domain[0]), layout.value.domain[1]))));
    const topSegs = lineSegments(top, curve);
    const botSegs = lineSegments(bottom, curve);
    const p = chartReveal(c, stagger * k);
    const gid = `${c.idPrefix}-area-${k}-${Math.round(plot.y)}-${Math.round(plot.h)}`;
    const cid = `${gid}-clip`;
    const fid = `${gid}-glow`;
    defs.push(
      <linearGradient key={gid} id={gid} gradientUnits="userSpaceOnUse" x1="0" y1={plot.y} x2="0" y2={plot.y + plot.h}>
        <stop offset="0" stopColor={color} stopOpacity={opacity} />
        <stop offset="1" stopColor={color} stopOpacity={spec.stacked ? opacity * 0.6 : sk?.area === 'solid' ? opacity : 0} />
      </linearGradient>,
      <clipPath key={cid} id={cid}><rect x={plot.x - 1} y={plot.y - 4 * u} width={(plot.w + 2) * p} height={plot.h + 8 * u} /></clipPath>,
    );
    if (glow) defs.push(<filter key={fid} id={fid} x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation={glowBlur * u} /></filter>);
    return (
      <g key={`a${k}`} clipPath={`url(#${cid})`} opacity={markOpacity(c, {series: k, seriesName: s.name}, emphasis)}>
        {topSegs.map((g, gi) => {
          const b = botSegs[gi];
          if (!b || g.samples.length < 2) return null;
          const d = `${pathOf(g.samples)}L${[...b.samples].reverse().map((q) => `${q.x.toFixed(2)} ${q.y.toFixed(2)}`).join('L')}Z`;
          return (
            <g key={gi}>
              {sk?.area === 'none' ? null : <path d={d} fill={`url(#${gid})`} stroke="none" />}
              {glow ? <path d={pathOf(g.samples)} fill="none" stroke={color} strokeWidth={Math.max(3, 6 * u)} strokeLinecap="round" strokeLinejoin="round" opacity={clamp01(opacity + 0.2)} filter={`url(#${fid})`} /> : null}
              {outline ? <path d={pathOf(g.samples)} fill="none" stroke={color} strokeWidth={Math.max(1.5, 3 * u * (sk ? sk.lineScale : 1))} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={c.patterns ? dashFor(k) : undefined} /> : null}
            </g>
          );
        })}
      </g>
    );
  });
  return <g><defs>{defs}</defs>{els}</g>;
};

export interface SparklineMarkProps extends Pick<LineMarkProps, 'curve' | 'only' | 'emphasis'> {
  /** Line thickness, design px. Default 3 (thinner than LineMark). */
  stroke?: number;
  /** Gradient area fill under the line. Default true. */
  area?: boolean;
  /** Soft glow on the area's top edge (see `AreaMark.glow`). Default true. */
  glow?: boolean;
}

/** Compact line for small-multiples / card scenes: thin stroke, gradient area with a soft glow, no dots or end labels. Place inside a small, axis-free `<Chart grid={false}>`. */
export const SparklineMark: React.FC<SparklineMarkProps> = ({stroke = 3, area = true, glow = true, curve, only, emphasis}) => (
  <g>
    {area ? <AreaMark curve={curve} opacity={0.3} outline={false} glow={glow} emphasis={emphasis} /> : null}
    <LineMark stroke={stroke} dots={false} endLabels={false} curve={curve} only={only} emphasis={emphasis} />
  </g>
);

export interface ScrubberProps {
  /** Which series to scrub. Default 0. */
  series?: number;
  /** Fractional data index (0..n-1); animate this from the caller to move the scrubber. */
  at: number;
  /** Dot radius, design px. Default 7. */
  radius?: number;
  /** How far the pulse ring grows beyond the dot, design px. Default 10. */
  pulseAmount?: number;
  /** Pulses per second. Default 1.1. */
  pulseRate?: number;
  /** Max width the hero value label may take, design px (feeds `numberSize`). Default 240. */
  labelWidth?: number;
  /** A vertical (or horizontal, if `orientation="horizontal"`) guide from the plot edge to the dot. Default true. */
  guide?: boolean;
  tone?: Tone;
}

/** Playhead on a line: a guide to the plot edge, a dot with a pulsing halo, and a hero value label (tabular figures, sized with `numberSize`). Pure in `at` and the chart's `frame`. */
export const Scrubber: React.FC<ScrubberProps> = ({series = 0, at, radius = 7, pulseAmount = 10, pulseRate = 1.1, labelWidth = 240, guide = true, tone}) => {
  const c = useChart();
  const {theme, spec, layout, frame, fps} = c;
  const u = unit(theme);
  const s = spec.series[series];
  if (!s) return null;
  const pt = scrubGeometry(layout, s.values, at);
  if (!pt) return null;
  const color = tone ? toneColor(theme, tone) : seriesColor(theme, series, s.tone);
  const t = (frame ?? 0) / fps;
  const pulse = clamp01(0.5 + 0.5 * Math.sin(2 * Math.PI * pulseRate * t));
  const text = formatNumber(pt.value, spec.yFormat ?? 'int');
  const size = numberSize(text, labelWidth * u, {min: 24 * u, max: 56 * u});
  const {plot, horizontal} = layout;
  const labelY = plot.y - 14 * u;
  return (
    <g>
      {guide ? (
        horizontal
          ? <line x1={plot.x} x2={plot.x + plot.w} y1={pt.y} y2={pt.y} stroke={rgba(theme.colors.text.primary, 0.14)} strokeWidth={Math.max(1, 1.5 * u)} />
          : <line x1={pt.x} x2={pt.x} y1={plot.y} y2={plot.y + plot.h} stroke={rgba(theme.colors.text.primary, 0.14)} strokeWidth={Math.max(1, 1.5 * u)} />
      ) : null}
      <circle cx={pt.x} cy={pt.y} r={radius * u + pulseAmount * u * pulse} fill={color} opacity={0.22 * (1 - pulse) + 0.08} />
      <circle cx={pt.x} cy={pt.y} r={radius * u} fill={color} stroke={theme.colors.background.base} strokeWidth={Math.max(2, radius * u * 0.4)} />
      <text x={horizontal ? plot.x + plot.w : pt.x} y={horizontal ? pt.y - 14 * u : labelY} textAnchor={horizontal ? 'end' : 'middle'}
        style={{fontFamily: theme.fonts.body, fontSize: size, fontWeight: theme.weights.bold, fill: color, fontVariantNumeric: 'tabular-nums'}}>{text}</text>
    </g>
  );
};

export interface BarMarkProps {
  /** Cap radius, design px, clamped to half the bar thickness. Default 10. */
  radius?: number;
  /** Seconds between neighbouring categories. Default 0.04. */
  stagger?: number;
  /** Seconds between series within a category. Default 0.03. */
  seriesStagger?: number;
  /** Overrides the chart's emphasis for this mark. */
  emphasis?: ChartEmphasis;
  /** Overrides the chart's skin for this mark. */
  skin?: ChartSkin;
}

/** Grouped or stacked bars (vertical or horizontal), growing from the baseline with rounded caps. Missing values draw nothing. */
export const BarMark: React.FC<BarMarkProps> = ({radius = 10, stagger = 0.04, seriesStagger = 0.03, emphasis, skin: ownSkin}) => {
  const c = useChart();
  const {theme, spec, layout} = c;
  const u = unit(theme);
  const skin = ownSkin ?? c.skin;
  const rects = barRects(layout, spec);
  const defs: React.ReactNode[] = [];
  const seen = new Set<number>();
  const out = (
    <g>
      {rects.map((row, k) => row.map((r, i) => {
        if (!r) return null;
        const p = chartReveal(c, i * stagger + k * seriesStagger);
        if (p <= 0) return null;
        let g = growRect(r, p);
        const color = seriesColor(theme, k, spec.series[k].tone);
        const mo = markOpacity(c, {id: String(spec.x[i]), index: i, series: k, seriesName: spec.series[k].name}, emphasis);
        const pattern = c.patterns ? patternFor(k) : undefined;
        if (!skin && !pattern) return <path key={`b${k}-${i}`} d={barPath(g, r.cap, radius * u)} fill={color} opacity={mo} />;
        const sk = skin ? skinSpec(skin) : undefined;
        if (sk && sk.thickness < 1) {
          const vert = r.dir === 'up' || r.dir === 'down';
          const full = vert ? g.w : g.h;
          const t = skinThickness(full, skin, 3 * u);
          g = vert ? {...g, x: g.x + (full - t) / 2, w: t} : {...g, y: g.y + (full - t) / 2, h: t};
        }
        const paint = bodyPaint(theme, color, skin, `${c.idPrefix}-bar-${k}`, {horizontal: layout.horizontal, pattern});
        if (!seen.has(k)) { seen.add(k); defs.push(...paint.defs.map((d, di) => <React.Fragment key={`d${k}-${i}-${di}`}>{d}</React.Fragment>)); }
        const d = barPath(g, r.cap, radius * u * (sk ? sk.radiusScale : 1));
        return (
          <g key={`b${k}-${i}`} opacity={mo}>
            <path d={d} fill={paint.fill} fillOpacity={paint.fillOpacity} stroke={paint.stroke} strokeWidth={paint.strokeWidth} />
            {paint.overlay ? <path d={d} fill={paint.overlay} /> : null}
            {sk?.sheen && r.dir === 'up' && g.w > 6 * u && g.h > 4 * u ? <line x1={g.x + 5 * u} x2={g.x + g.w - 5 * u} y1={g.y + Math.max(1, 1.5 * u)} y2={g.y + Math.max(1, 1.5 * u)} stroke={rgba(theme.colors.text.primary, 0.35)} strokeWidth={Math.max(1, 1.5 * u)} strokeLinecap="round" /> : null}
          </g>
        );
      }))}
    </g>
  );
  return defs.length ? <g><defs>{defs}</defs>{out}</g> : out;
};


export interface PointMarkProps {
  /** Design px, scaled by the theme. Default 7. */
  radius?: number;
  /** Seconds between points. Default 0.05. */
  stagger?: number;
  /** Seconds between series. Default 0.1. */
  seriesStagger?: number;
  /** Stem from the baseline to each point (lollipop). Default false (dot plot). */
  stem?: boolean;
  /** Stem width, design px. Default 3. */
  stemWidth?: number;
  only?: readonly number[];
  /** Overrides the chart's emphasis for this mark. */
  emphasis?: ChartEmphasis;
  /** Overrides the chart's skin for this mark. */
  skin?: ChartSkin;
}

/** Dots at every data point (scatter / dot plot); with `stem` a lollipop. Works vertical and horizontal. Gaps draw nothing. */
export const PointMark: React.FC<PointMarkProps> = ({radius = 7, stagger = 0.05, seriesStagger = 0.1, stem = false, stemWidth = 3, only, emphasis, skin: ownSkin}) => {
  const c = useChart();
  const {theme, spec, layout} = c;
  const u = unit(theme);
  const skin = ownSkin ?? c.skin;
  const sk = skin ? skinSpec(skin) : undefined;
  const zero = Math.min(Math.max(0, layout.value.domain[0]), layout.value.domain[1]);
  return (
    <g>
      {spec.series.map((s, k) => {
        if (only && !only.includes(k)) return null;
        const color = seriesColor(theme, k, s.tone);
        return s.values.map((v, i) => {
          if (isMissing(v)) return null;
          const p = chartReveal(c, k * seriesStagger + i * stagger);
          if (p <= 0) return null;
          const pt = layout.point(i, v);
          const base = layout.point(i, zero);
          const end = {x: base.x + (pt.x - base.x) * p, y: base.y + (pt.y - base.y) * p};
          return (
            <g key={`p${k}-${i}`} opacity={markOpacity(c, {id: String(spec.x[i]), index: i, series: k, seriesName: s.name}, emphasis)}>
              {stem ? <line x1={base.x} y1={base.y} x2={end.x} y2={end.y} stroke={color} strokeWidth={stemWidth * u * (sk ? sk.lineScale : 1)} strokeLinecap="round" strokeDasharray={c.patterns ? dashFor(k) : undefined} /> : null}
              {sk ? (
                <circle cx={stem ? end.x : pt.x} cy={stem ? end.y : pt.y} r={radius * u * (stem ? 1 : p) * (skin === 'minimal' ? 0.7 : 1)} fill={sk.fill === 'tint' && skin === 'outline' ? theme.colors.background.base : color} fillOpacity={skin === 'glass' ? sk.fillOpacity : 1}
                  stroke={sk.edgeOpacity > 0 ? color : undefined} strokeWidth={sk.edgeOpacity > 0 ? Math.max(1.5, sk.edgeWidth * 1.5 * u) : undefined} />
              ) : <circle cx={stem ? end.x : pt.x} cy={stem ? end.y : pt.y} r={radius * u * (stem ? 1 : p)} fill={color} />}
            </g>
          );
        });
      })}
    </g>
  );
};

export interface RuleMarkProps {
  /** Value on the value axis. */
  value: number;
  label?: string;
  /** Append the formatted value (chart yFormat) to the label. */
  showValue?: boolean;
  tone?: Tone;
  dashed?: boolean;
  /** Seconds after the chart's start. */
  delay?: number;
}

/** Reference line across the plot with an optional label. Outside the value domain it draws nothing. */
export const RuleMark: React.FC<RuleMarkProps> = ({value, label, showValue = false, tone = 'secondary', dashed = true, delay = 0}) => {
  const c = useChart();
  const {theme, spec, layout} = c;
  const u = unit(theme);
  const [d0, d1] = layout.value.domain;
  if (value < Math.min(d0, d1) || value > Math.max(d0, d1)) return null;
  const p = chartReveal(c, delay);
  const pos = layout.value(value);
  const {plot, horizontal} = layout;
  const font = roleFontPx(theme, 'caption');
  const color = toneColor(theme, tone);
  const text = [label, showValue ? formatNumber(value, spec.yFormat ?? 'int') : ''].filter(Boolean).join(' ');
  const dash = dashed ? `${8 * u} ${8 * u}` : undefined;
  return (
    <g>
      {horizontal
        ? <line x1={pos} x2={pos} y1={plot.y} y2={plot.y + plot.h * p} stroke={color} strokeWidth={Math.max(1.5, 2.5 * u)} strokeDasharray={dash} />
        : <line x1={plot.x} x2={plot.x + plot.w * p} y1={pos} y2={pos} stroke={color} strokeWidth={Math.max(1.5, 2.5 * u)} strokeDasharray={dash} />}
      {text ? (
        <text x={horizontal ? pos + 6 * u : plot.x + plot.w} y={horizontal ? plot.y + font : pos - 6 * u} textAnchor={horizontal ? 'start' : 'end'} opacity={clamp01((p - 0.5) * 2)}
          style={{fontFamily: theme.fonts.body, fontSize: font, fontWeight: theme.weights.bold, fill: theme.colors.text.secondary, fontVariantNumeric: 'tabular-nums'}}>{text}</text>
      ) : null}
    </g>
  );
};
