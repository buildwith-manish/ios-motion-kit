/** One glass bar split into parts, with a Chip legend. Pure function of `frame`. */
import React from 'react';
import {Glass} from '../glass';
import {iosSpring} from '../motion';
import {Chip} from '../ui';
import {consistentFormat} from '../text/consistentFormat';
import {formatNumber, type FormatPresetName, type FormatSpec} from '../text/format';
import {radius, space, textStyle, unit, type Theme} from '../tokens';
import {seriesColor} from './palette';
import {stackedShares, type StackedPart} from './stackedParts';

export interface StackedBarProps {
  frame: number;
  start?: number;
  theme: Theme;
  parts: readonly StackedPart[];
  /** Legend figures. Default 'percent'. */
  labelMode?: 'percent' | 'value';
  format?: FormatPresetName | FormatSpec;
  highlight?: string;
  width: number;
  barHeight?: number;
}

export const StackedBar: React.FC<StackedBarProps> = ({frame, start = 0, theme, parts, labelMode = 'percent', format = 'int', highlight, width, barHeight}) => {
  const u = unit(theme);
  const time = frame / theme.canvas.fps;
  const font = Math.max(36, 36 * u);
  const h = barHeight ?? 120 * u;
  const shares = stackedShares(parts);
  const spec = consistentFormat(parts.map((p) => p.value), format);
  const grow = Math.max(0, iosSpring(time - start, 0.7));
  const dim = (id: string) => (highlight && highlight !== id ? 0.45 : 1);
  return (
    <div style={{width, display: 'flex', flexDirection: 'column', gap: space(theme, 6)}}>
      <Glass tier="chip" theme={theme} radius={radius(theme, 'lg')} style={{width: '100%', height: h}}>
        <div style={{position: 'relative', width: '100%', height: '100%'}}>
          {shares.map((s, i) => (
            <div key={s.id} style={{position: 'absolute', top: 0, bottom: 0, left: s.x * grow * width, width: Math.max(0, s.share * grow * width - 3 * u), background: seriesColor(theme, i), opacity: dim(s.id)}} />
          ))}
        </div>
      </Glass>
      <div style={{display: 'flex', flexWrap: 'wrap', gap: space(theme, 4)}}>
        {shares.map((s, i) => (
          <Chip key={s.id} frame={frame} start={start + 0.3 + i * 0.1} theme={theme} kitRole="rail" label={
            <span style={{...textStyle(theme, 'body', {weight: 'bold', tabular: true}), fontSize: font, display: 'inline-flex', alignItems: 'center', gap: space(theme, 3), opacity: dim(s.id)}}>
              <span style={{width: font * 0.55, height: font * 0.55, borderRadius: '50%', background: seriesColor(theme, i)}} />
              {s.label} · {labelMode === 'percent' ? `${s.percent}%` : formatNumber(s.value, spec)}
            </span>
          } />
        ))}
      </div>
    </div>
  );
};
