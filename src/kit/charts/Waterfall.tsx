/** Glass waterfall: start bar, signed steps, optional end bar. Pure function of `frame`. */
import React from 'react';
import {Glass} from '../glass';
import {enterStack} from '../motion';
import {NumberText} from '../text';
import {consistentFormat} from '../text/consistentFormat';
import type {FormatPresetName, FormatSpec} from '../text/format';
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
