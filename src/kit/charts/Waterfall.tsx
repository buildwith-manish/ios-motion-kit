/** Glass waterfall: start bar, signed steps, optional end bar. Pure function of `frame`. */
import React from 'react';
import {Glass} from '../glass';
import {enterStack} from '../motion';
import {NumberText} from '../text';
import {consistentFormat} from '../text/consistentFormat';
import {formatNumber, type FormatPresetName, type FormatSpec} from '../text/format';
import {buildRollSegments, rollValueAt} from '../text/numberRoll';
import {radius, textStyle, unit, type Theme} from '../tokens';
import {rgba} from '../tokens/color';
import {flowLayout, flowY, type WaterfallPoint, type WaterfallStepInput} from './waterfallLayout';

export interface StartEndWaterfallProps {
  frame: number;
  /** Second the first bar starts rising. */
  start?: number;
  theme: Theme;
  startValue: WaterfallPoint;
  steps: readonly WaterfallStepInput[];
  end?: {id?: string; label: string};
  format?: FormatPresetName | FormatSpec;
  /** Bar id to keep at full strength; the others dim. */
  highlight?: string;
  width: number;
  height: number;
  stagger?: number;
}

export const StartEndWaterfall: React.FC<StartEndWaterfallProps> = ({frame, start = 0, theme, startValue, steps, end, format = 'int', highlight, width, height, stagger = 0.12}) => {
  const layout = flowLayout(startValue, steps, end);
  const u = unit(theme);
  const time = frame / theme.canvas.fps;
  const items = enterStack(layout.bars.length, {start, stagger});
  const spec = consistentFormat(layout.bars.map((b) => b.value), format);
  const font = Math.max(36, 36 * u);
  const labelH = font * 2.4;
  const valueH = font * 1.4;
  const plotH = Math.max(1, height - labelH - valueH);
  const slot = width / layout.bars.length;
  const barW = slot * 0.7;
  const y = (v: number) => valueH + flowY(layout, v) * plotH;
  const color = {start: theme.colors.text.secondary, gain: theme.colors.semantic.positive, drop: theme.colors.semantic.negative, end: theme.colors.accent};
  return (
    <div style={{position: 'relative', width, height}}>
      {layout.bars.map((b, i) => {
        const p = Math.max(0, items[i].progress(time));
        const shown = Math.min(1, p);
        const tip = b.from + (b.to - b.from) * p;
        const top = Math.min(y(b.from), y(tip));
        const left = i * slot + (slot - barW) / 2;
        const dim = highlight && highlight !== b.id ? 0.45 : 1;
        const next = layout.bars[i + 1];
        return (
          <React.Fragment key={b.id}>
            <div style={{position: 'absolute', left, top, width: barW, height: Math.max(4 * u, Math.abs(y(tip) - y(b.from))), opacity: shown * dim}}>
              <Glass tier="chip" theme={theme} radius={Math.min(radius(theme, 'md'), barW / 2)} style={{width: '100%', height: '100%'}}>
                <div style={{position: 'absolute', inset: 0, background: rgba(color[b.kind], b.kind === 'start' ? 0.55 : 0.82)}} />
              </Glass>
            </div>
            <div style={{position: 'absolute', left: i * slot, width: slot, top: Math.min(y(b.from), y(b.to)) - valueH, display: 'flex', justifyContent: 'center', opacity: shown * dim}}>
              <NumberText frame={frame} start={items[i].start} duration={0.7} theme={theme} to={b.value} format={b.kind === 'gain' ? {...spec, sign: 'always'} : spec} fontSize={font} />
            </div>
            <div style={{...textStyle(theme, 'caption', {color: 'secondary', weight: 'bold'}), position: 'absolute', left: i * slot, width: slot, top: height - labelH + font * 0.2, fontSize: font, lineHeight: 1.1, textAlign: 'center', overflowWrap: 'anywhere', opacity: shown * dim}}>{b.label}</div>
            {next && (
              <div style={{position: 'absolute', left: left + barW, width: slot - barW, top: y(b.to), height: Math.max(1, 2 * u), background: rgba(theme.colors.text.tertiary, 0.6), opacity: Math.min(1, Math.max(0, items[i + 1].progress(time)))}} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

/** One row of a horizontal waterfall: a bar from `from` to `to` on a 0..`max` track, with its label and figure in fixed columns. */
export interface WaterfallRow {
  id: string;
  label: string;
  from: number;
  to: number;
  /** The figure printed on the row (signed). */
  value: number;
  /** Theme-derived bar colour. */
  color: string;
  /** 0..1 entrance: the row drops in and its bar grows from `from` to `to`. Overshoot is clamped for the bar. */
  progress: number;
  /** Opacity of the bar and of the text (kept apart so dimmed text stays readable). */
  barOpacity?: number;
  textOpacity?: number;
  /** Extra offset of the bar in px (idle motion). */
  shift?: number;
  /** Second the row's figure starts rolling. */
  rollAt: number;
}

export interface WaterfallRowsProps {
  frame: number;
  theme: Theme;
  rows: readonly WaterfallRow[];
  max: number;
  format: FormatPresetName | FormatSpec;
  width: number;
  rowHeight: number;
  rowGap: number;
  columnGap: number;
  labelWidth: number;
  valueWidth: number;
  labelFont: number;
  labelLines?: number;
  valueFont: number;
}

/** The waterfall turned on its side: one row per step, so labels never share a slot with another label. */
export const WaterfallRows: React.FC<WaterfallRowsProps> = ({frame, theme, rows, max, format, width, rowHeight, rowGap, columnGap, labelWidth, valueWidth, labelFont, labelLines = 1, valueFont}) => {
  const u = unit(theme);
  const track = Math.max(1, width - labelWidth - valueWidth - 2 * columnGap);
  /** flowY measures from the high end; here the track starts at 0 on the left. */
  const x = (v: number): number => (1 - flowY({min: 0, max}, v)) * track;
  const barH = rowHeight * 0.62;
  const time = frame / theme.canvas.fps;
  return (
    <div style={{width, display: 'flex', flexDirection: 'column', gap: rowGap}}>
      {rows.map((r) => {
        const shown = Math.max(0, Math.min(1, r.progress));
        const tip = r.from + (r.to - r.from) * shown;
        const left = Math.min(x(r.from), x(tip));
        const w = Math.max(4 * u, Math.abs(x(tip) - x(r.from)));
        return (
          <div key={r.id} style={{display: 'flex', alignItems: 'center', gap: columnGap, height: rowHeight, opacity: shown, transform: `translateY(${(r.progress - 1) * 36 * u}px)`}}>
            <div style={{...textStyle(theme, 'body', {weight: 'bold'}), width: labelWidth, flex: 'none', fontSize: labelFont, lineHeight: 1.1, opacity: r.textOpacity, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: labelLines, WebkitBoxOrient: 'vertical', overflowWrap: 'anywhere'}}>{r.label}</div>
            <div style={{position: 'relative', width: track, flex: 'none', height: barH}}>
              <div style={{position: 'absolute', left: Math.min(left, track - w), width: w, top: 0, height: barH, opacity: r.barOpacity, transform: `translateY(${r.shift ?? 0}px)`}}>
                {/* Plain fill: the card behind is the glass, so ten rows do not stack ten blur effects. */}
                <div style={{width: '100%', height: '100%', borderRadius: Math.min(radius(theme, 'sm'), w / 2), background: r.color}} />
              </div>
            </div>
            <div style={{width: valueWidth, flex: 'none', display: 'flex', justifyContent: 'flex-end', opacity: r.textOpacity, whiteSpace: 'nowrap'}}>
              {/* Formatted text of the rolling value, so the resting figure is always exactly the formatted number. */}
              <span style={{...textStyle(theme, 'body', {weight: 'bold', tabular: true}), fontSize: valueFont, lineHeight: 1.1}}>{formatNumber(rollValueAt(time, buildRollSegments({from: 0, to: r.value, start: r.rollAt, duration: 0.6})), format)}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
};
