import {lum, parseColor} from '../tokens/contrast';
import type {Theme, ThemeStyle} from '../tokens/types';
import {DENSITY} from './density';
import {MOTION_SCALE} from './motion';
import type {DensityLimits} from './types';

/** Style of any theme: the pack's own, or one derived from the theme's colours (old themes: normal motion, balanced density, card glass). Never undefined. */
export const styleOf = (theme: Theme): ThemeStyle => {
  if (theme.style) return theme.style;
  const c = theme.colors;
  return {
    pack: theme.name, appearance: lum(parseColor(c.background.base).rgb) > 0.4 ? 'light' : 'dark',
    gain: c.semantic.positive, loss: c.semantic.negative, gainFill: c.semantic.positive, lossFill: c.semantic.negative, neutral: c.text.tertiary,
    glassTier: 'card', motion: 'normal', density: 'balanced',
  };
};

/** Gain/loss mark: the arrow and sign that must accompany the colour (never colour alone). Zero is neutral. */
export const gainLossMark = (delta: number): {kind: 'gain' | 'loss' | 'flat'; arrow: '▲' | '▼' | '–'; sign: '+' | '−' | ''} =>
  delta > 0 ? {kind: 'gain', arrow: '▲', sign: '+'} : delta < 0 ? {kind: 'loss', arrow: '▼', sign: '−'} : {kind: 'flat', arrow: '–', sign: ''};

/** Text colour for a delta (text-safe gain/loss, neutral at 0). */
export const deltaColor = (theme: Theme, delta: number): string => {
  const s = styleOf(theme);
  return delta > 0 ? s.gain : delta < 0 ? s.loss : s.neutral;
};
/** Fill colour for a delta (bars, rings, lines). */
export const deltaFill = (theme: Theme, delta: number): string => {
  const s = styleOf(theme);
  return delta > 0 ? s.gainFill : delta < 0 ? s.lossFill : s.neutral;
};

export const densityOf = (theme: Theme): DensityLimits => DENSITY[styleOf(theme).density];
/** Stagger gap in seconds scaled by the theme's personality (use instead of a fixed gap in new components). */
export const staggerOf = (theme: Theme, key: 'tight' | 'base' | 'loose' = 'base'): number => theme.motion.stagger[key];
export const personalityScale = (theme: Theme) => MOTION_SCALE[styleOf(theme).motion];
