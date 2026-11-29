import type {CSSProperties} from 'react';
import {unit} from '../tokens/helpers';
import {scaleStyle} from '../tokens/typeScale';
import type {Theme, TypeScaleExtraRole, TypeScaleRole} from '../tokens/types';
import {measureText, metricsForFace} from '../text/metrics';
import {KIT_ROUNDED_FAMILY} from '../tokens/fonts';
import type {NumberStyleName, RoundedStyleName} from './names';

type ScaleRole = TypeScaleRole | TypeScaleExtraRole;

export interface NumberStyleOptions {
  /** Scale role (default 'hero'). */
  role?: ScaleRole;
  scale?: number;
}

/** Share of the primary text colour mixed into the bottom of a gradient numeral. Both ends keep the accent-text contrast. */
export const GRADIENT_MIX = 0.45;
/** Outline stroke as a share of the font size. */
export const OUTLINE_STROKE_EM = 0.022;

/**
 * Hero-number looks in the pack accent, always tabular with size-based tracking:
 * `numberTabular` (primary text), `numberGradient` (accent text fading toward primary text, clipped to the glyphs),
 * `numberOutline` (hairline stroke in accent text, no fill). `color` stays the accent text colour so contrast audits read a real colour.
 * @example <div style={numberStyle(theme, 'numberGradient')}>$48,250</div>
 */
export const numberStyle = (theme: Theme, name: NumberStyleName, opts: NumberStyleOptions = {}): CSSProperties => {
  const base = scaleStyle(theme, opts.role ?? 'hero', {scale: opts.scale, tabular: true, autoTracking: true});
  if (name === 'numberTabular') return base;
  const accent = theme.colors.accentText;
  if (name === 'numberGradient') {
    return {...base, color: accent, backgroundImage: `linear-gradient(180deg, ${accent} 0%, color-mix(in srgb, ${accent} ${Math.round((1 - GRADIENT_MIX) * 100)}%, ${theme.colors.text.primary}) 100%)`, WebkitBackgroundClip: 'text', backgroundClip: 'text', WebkitTextFillColor: 'transparent'};
  }
  const size = base.fontSize as number;
  return {...base, color: accent, WebkitTextFillColor: 'transparent', WebkitTextStroke: `${Math.max(1, size * OUTLINE_STROKE_EM)}px ${accent}`};
};

/** Rounded-role entries: design px, weight, tracking in em. Badges and timers only, never body text. */
export const ROUNDED_STYLES: Readonly<Record<RoundedStyleName, {size: number; weight: number; tracking: number; lineHeight: number}>> = {
  roundedBadge: {size: 32, weight: 600, tracking: 0.01, lineHeight: 1.2},
  roundedTimer: {size: 64, weight: 700, tracking: -0.01, lineHeight: 1},
};

/**
 * Nunito rounded face for badges and timers. Nunito has no tabular feature, so pair timers with roundedTextWidth to keep a fixed box.
 * @example <span style={roundedStyle(theme, 'roundedTimer')}>02:45</span>
 */
export const roundedStyle = (theme: Theme, name: RoundedStyleName, opts: {scale?: number; color?: 'primary' | 'secondary' | 'accent' | (string & {})} = {}): CSSProperties => {
  const r = ROUNDED_STYLES[name];
  const c = opts.color ?? 'primary';
  return {
    fontFamily: `"${KIT_ROUNDED_FAMILY}", ${theme.fonts.body}`, fontSize: r.size * (opts.scale ?? 1) * unit(theme), fontWeight: r.weight, lineHeight: r.lineHeight,
    letterSpacing: `${r.tracking}em`, margin: 0, color: c === 'primary' ? theme.colors.text.primary : c === 'secondary' ? theme.colors.text.secondary : c === 'accent' ? theme.colors.accentText : c,
  };
};

/** Pure: mm:ss from seconds (rounded down, never negative). @example timerText(165) // '02:45' */
export const timerText = (seconds: number): string => {
  const s = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * Fixed box width in px for a rounded string: every digit counts as the widest digit, so a counting timer never moves its neighbours.
 * @example roundedTextWidth('02:45', 64, 700)
 */
export const roundedTextWidth = (text: string, fontSize: number, weight: number = 700, trackingEm: number = 0): number => {
  const m = metricsForFace('rounded', weight);
  const widest = Math.max(...'0123456789'.split('').map((d) => measureText(d, 1, m)));
  let em = 0, n = 0;
  for (const ch of text) { em += /[0-9]/.test(ch) ? widest : measureText(ch, 1, m); n++; }
  return (em + n * trackingEm) * fontSize;
};
