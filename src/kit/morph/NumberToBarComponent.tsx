import React from 'react';
import type {CSSProperties, ReactNode} from 'react';
import {toneColor, type Tone} from '../dataviz/common';
import {useTheme} from '../tokens/ThemeProvider';
import type {Rect} from '../transitions/types';
import {numberToBarState, type NumberToBarOptions} from './numberToBarMath';

export interface NumberToBarProps extends Omit<NumberToBarOptions, 'fromRect' | 'toRect'> {
  frame: number;
  start: number;
  fromRect: Rect;
  toRect: Rect;
  tone?: Tone;
  style?: CSSProperties;
  children?: ReactNode;
}

/** Morphs a number box into a theme-colored bar segment using only frame-driven transforms and opacity. */
export const NumberToBar: React.FC<NumberToBarProps> = ({
  frame,
  start,
  fromRect,
  toRect,
  tone = 'accent',
  response,
  bounce,
  initialVelocity,
  style,
  children,
}) => {
  const theme = useTheme();
  if (!Number.isFinite(frame)) throw new RangeError('NumberToBar: frame must be finite');
  const state = numberToBarState(frame / theme.canvas.fps, start, {fromRect, toRect, response, bounce, initialVelocity});
  const fill = toneColor(theme, tone);
  return (
    <div
      style={{
        ...style,
        position: 'absolute',
        left: 0,
        top: 0,
        width: state.rect.width,
        height: state.rect.height,
        boxSizing: 'border-box',
        overflow: 'hidden',
        borderRadius: state.radius,
        pointerEvents: 'none',
        transform: `translate3d(${state.rect.x}px, ${state.rect.y}px, 0)`,
        transformOrigin: 'top left',
      }}
    >
      <div aria-hidden style={{position: 'absolute', inset: 0, borderRadius: state.radius, background: fill, opacity: state.barOpacity}} />
      <div style={{position: 'relative', zIndex: 1, display: 'flex', width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center', opacity: state.numberOpacity, transform: `scale(${state.numberScale})`, transformOrigin: 'center'}}>
        {children}
      </div>
    </div>
  );
};
