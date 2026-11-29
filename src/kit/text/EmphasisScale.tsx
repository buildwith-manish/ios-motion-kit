import React from 'react';
import {useTheme} from '../tokens/ThemeProvider';
import type {Theme} from '../tokens/types';
import {emphasisBoxWidth, emphasisState, KINETIC_MIN_TEXT, weightLadder, type EmphasisOptions} from './kineticMath';
import {metricsForWeight} from './metrics';

export interface EmphasisScaleProps extends EmphasisOptions {
  frame: number;
  /** Seconds. */
  start: number;
  /** The word (plain string). */
  children: string;
  /** Font size of the surrounding text, px (floored at 28). Needed to reserve the word's box. */
  fontSize: number;
  theme?: Theme;
  fps?: number;
}

/**
 * One word that scales up and gains weight (400 -> 500 -> 600 -> 700) on a spring and settles. Its box is reserved at
 * the heaviest weight and the scale is a transform, so neighbouring words never move. Pure function of `frame`.
 * @example Savings grow <EmphasisScale frame={frame} start={2} fontSize={64}>faster</EmphasisScale>
 */
export const EmphasisScale: React.FC<EmphasisScaleProps> = ({frame, start, children, fontSize, theme: themeProp, fps, ...opts}) => {
  const ctx = useTheme();
  const theme = themeProp ?? ctx;
  const size = Math.max(KINETIC_MIN_TEXT, fontSize);
  const ladder = weightLadder(theme.weights);
  const st = emphasisState(frame / (fps ?? theme.canvas.fps), start, opts, ladder.length);
  const width = emphasisBoxWidth(children, size, metricsForWeight(ladder[ladder.length - 1])) * 1.03;
  return (
    <span data-kit-role="emphasis" style={{display: 'inline-block', width, textAlign: 'center', whiteSpace: 'nowrap', fontWeight: ladder[st.weightIndex], transform: `scale(${st.scale})`, transformOrigin: '50% 70%'}}>
      {children}
    </span>
  );
};
