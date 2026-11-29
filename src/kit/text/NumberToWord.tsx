import React from 'react';
import {useTheme} from '../tokens/ThemeProvider';
import {unit} from '../tokens/helpers';
import {textStyle} from '../tokens/text';
import type {Theme, TypeRole} from '../tokens/types';
import {metricsForTheme} from './metrics';
import {KINETIC_MIN_TEXT, swapProgress, swapState, swapWidth} from './kineticMath';

export interface NumberToWordProps {
  frame: number;
  /** Seconds. */
  start: number;
  from: string;
  to: string;
  /** Seconds. Default 0.7. */
  duration?: number;
  /** px; floored at 28. Default 120 at the 1080 design size. */
  fontSize?: number;
  role?: TypeRole;
  color?: 'primary' | 'secondary' | 'tertiary' | 'accent' | (string & {});
  theme?: Theme;
  fps?: number;
  kitRole?: 'hero' | 'secondary';
}

/**
 * Swaps one string for another (e.g. "$43.8K" -> "12% less") on a shared baseline: cross-fade, small vertical move,
 * and a container whose width follows the width tables so surrounding layout never jumps. Pure function of `frame`.
 * @example <NumberToWord frame={frame} start={2} from="$43.8K" to="12% less" />
 */
export const NumberToWord: React.FC<NumberToWordProps> = ({frame, start, from, to, duration = 0.7, fontSize, role = 'number', color, theme: themeProp, fps, kitRole = 'hero'}) => {
  const ctx = useTheme();
  const theme = themeProp ?? ctx;
  const time = frame / (fps ?? theme.canvas.fps);
  const size = Math.max(KINETIC_MIN_TEXT, fontSize ?? 120 * unit(theme));
  const base = textStyle(theme, role, {color, tabular: true});
  const metrics = metricsForTheme(theme, theme.weights[theme.type[role].weight], theme.type[role].family);
  const tracking = theme.type[role].tracking;
  const p = swapProgress(time, start, duration);
  const s = swapState(p, size * 0.25);
  const lineHeight = (base.lineHeight as number) ?? 1.1;
  const layer = (text: string, st: {opacity: number; y: number; blur: number}): React.ReactNode => (
    <span style={{position: 'absolute', left: 0, top: 0, whiteSpace: 'nowrap', opacity: st.opacity, transform: `translateY(${st.y}px)`, filter: st.blur > 0.05 ? `blur(${st.blur}px)` : undefined}}>{text}</span>
  );
  return (
    <div data-kit-role={kitRole} style={{...base, fontSize: size, lineHeight, position: 'relative', display: 'inline-block', height: size * lineHeight, width: swapWidth(p, from, to, size, metrics, tracking) * 1.03, direction: 'ltr'}}>
      {p < 1 && layer(from, s.out)}
      {p > 0 && layer(to, s.in)}
    </div>
  );
};
