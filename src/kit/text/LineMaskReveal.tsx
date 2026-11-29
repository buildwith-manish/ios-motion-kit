import React from 'react';
import {useTheme} from '../tokens/ThemeProvider';
import {unit} from '../tokens/helpers';
import type {Theme} from '../tokens/types';
import {RevealText, type RevealTextProps} from './RevealText';
import {KINETIC_MIN_TEXT} from './kineticMath';

export interface LineMaskRevealProps extends Pick<RevealTextProps, 'text' | 'frame' | 'start' | 'gap' | 'response' | 'align' | 'color' | 'maxWidth' | 'maxLines' | 'role' | 'weight' | 'fps' | 'direction'> {
  /** px; floored at 28. Default 96 at the 1080 design size. */
  fontSize?: number;
  theme?: Theme;
  /** data-kit-role for layout lint. Default 'hero'. */
  kitRole?: 'hero' | 'secondary';
}

/**
 * Headline whose lines rise through a mask, staggered by line (extends RevealText mode="lines" mask; no blur).
 * Lines come from the width tables. @example <LineMaskReveal text="Make every line count" frame={frame} start={0.3} />
 */
export const LineMaskReveal: React.FC<LineMaskRevealProps> = ({fontSize, theme: themeProp, kitRole = 'hero', ...rest}) => {
  const ctx = useTheme();
  const theme = themeProp ?? ctx;
  const size = Math.max(KINETIC_MIN_TEXT, fontSize ?? 96 * unit(theme));
  return (
    <div data-kit-role={kitRole}>
      <RevealText {...rest} theme={theme} fontSize={size} mode="lines" mask blur={0} />
    </div>
  );
};
