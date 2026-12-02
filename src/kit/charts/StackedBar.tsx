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
  /** Own growth of each segment, 0..1 (e.g. staggered springs). Given, each grows in place from its left edge. */
  progress?: readonly number[];
  /** Exact fill per segment (theme-derived colours). Default: the series colours. */
  colors?: readonly string[];
  /** Opacity per segment, 0..1. Default: from `highlight`. */
  opacities?: readonly number[];
  /** Draw the chip legend. Default true. */
  legend?: boolean;
}

export const StackedBar: React.FC<StackedBarProps> = ({frame, start = 0, theme, parts, labelMode = 'percent', format = 'int', highlight, width, barHeight, progress, colors, opacities, legend = true}) => {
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
          {shares.map((s, i) => {
            const own = progress?.[i];
            const left = s.x * (own === undefined ? grow : 1) * width;
            const w = s.share * (own === undefined ? grow : Math.max(0, Math.min(1, own))) * width - 3 * u;
            return <div key={s.id} style={{position: 'absolute', top: 0, bottom: 0, left, width: Math.max(0, w), background: colors?.[i] ?? seriesColor(theme, i), opacity: opacities?.[i] ?? dim(s.id)}} />;
          })}
        </div>
      </Glass>
      {legend && <div style={{display: 'flex', flexWrap: 'wrap', gap: space(theme, 4)}}>
        {shares.map((s, i) => (
          <Chip key={s.id} frame={frame} start={start + 0.3 + i * 0.1} theme={theme} kitRole="rail" label={
            <span style={{...textStyle(theme, 'body', {weight: 'bold', tabular: true}), fontSize: font, display: 'inline-flex', alignItems: 'center', gap: space(theme, 3), opacity: dim(s.id)}}>
              <span style={{width: font * 0.55, height: font * 0.55, borderRadius: '50%', background: seriesColor(theme, i)}} />
              {s.label} · {labelMode === 'percent' ? `${s.percent}%` : formatNumber(s.value, spec)}
            </span>
          } />
        ))}
      </div>}
    </div>
  );
};
