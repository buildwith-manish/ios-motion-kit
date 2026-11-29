/** Step chart for tiered / threshold values. */
import React from 'react';
import {iosEase} from '../motion/ios';
import {consistentFormat} from '../text/consistentFormat';
import {formatNumber, type FormatPresetName, type FormatSpec} from '../text/format';
import {textStyle, unit, type Theme} from '../tokens';
import {rgba} from '../tokens/color';
import {stepPath, type Tier} from './stepPath';

export interface StepChartProps {
  frame: number;
  start?: number;
  theme: Theme;
  tiers: readonly Tier[];
  xMax: number;
  /** Formats for the thresholds (x) and the tier values (y). */
  xFormat?: FormatPresetName | FormatSpec;
  format?: FormatPresetName | FormatSpec;
  width: number;
  height: number;
  duration?: number;
}

export const StepChart: React.FC<StepChartProps> = ({frame, start = 0, theme, tiers, xMax, xFormat = 'int', format = 'int', width, height, duration = 1.8}) => {
  const u = unit(theme);
  const font = Math.max(36, 36 * u);
  const top = font * 1.6;
  const plotH = Math.max(1, height - top - font * 1.8);
  const geo = stepPath(tiers, xMax, width, plotH);
  const p = iosEase(Math.max(0, Math.min(1, (frame / theme.canvas.fps - start) / duration)));
  const ySpec = consistentFormat(tiers.map((t) => t.value), format);
  const xSpec = consistentFormat(tiers.map((t) => t.from), xFormat);
  const text: React.CSSProperties = {...textStyle(theme, 'body', {weight: 'bold', tabular: true}), position: 'absolute', fontSize: font, whiteSpace: 'nowrap'};
  return (
    <div style={{position: 'relative', width, height}}>
      <svg width={width} height={plotH} style={{position: 'absolute', left: 0, top, overflow: 'visible'}}>
        <line x1={0} x2={width} y1={plotH} y2={plotH} stroke={rgba(theme.colors.text.tertiary, 0.6)} strokeWidth={2 * u} />
        <path d={geo.d} fill="none" stroke={theme.colors.accent} strokeWidth={10 * u} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} opacity={p > 0 ? 1 : 0} />
      </svg>
      {tiers.map((t, i) => {
        const a = geo.points[2 * i];
        const b = geo.points[2 * i + 1];
        const shown = Math.max(0, Math.min(1, (p * width - a.x) / (font * 2)));
        return (
          <React.Fragment key={t.from}>
            <div style={{...text, left: a.x, width: b.x - a.x, top: top + a.y - font * 1.5, textAlign: 'center', opacity: shown}}>{formatNumber(t.value, ySpec)}</div>
            <div style={{...text, left: a.x, top: top + plotH + font * 0.4, color: theme.colors.text.secondary, opacity: shown}}>{formatNumber(t.from, xSpec)}</div>
          </React.Fragment>
        );
      })}
    </div>
  );
};
