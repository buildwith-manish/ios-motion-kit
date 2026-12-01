/**
 * The design tokens the real Shorts end card reads. Ported from PayRanked-video3 (branch video-2-shorts,
 * src/theme.ts), trimmed to what EndCard.tsx uses: the palette C, the font stacks F, the tabular-figures
 * style and the seconds -> design-frames helper.
 *
 * F holds the resolved PAYRANKED_FONTS strings from src/fontshare/load-fonts.ts (Clash Display + Satoshi,
 * self-hosted variable woff2 files): fonts.ts loads the two faces from public/kit/shorts/fonts/, and without
 * them the browser simply falls down each stack.
 */
import {DESIGN_FPS} from './clock';
import type {CSSProperties} from 'react';

export const C = {
  navy1: '#143A66',
  navy2: '#0A1D38',
  navy3: '#050E1D',
  emerald: '#19C37D',
  mint: '#3DF0A8',
  red: '#FF5C5C',
  amber: '#FFB020',
  text: '#E8EEF7',
  muted: '#8DA2BB',
};

/** Font stacks for all components. Source of truth is PAYRANKED_FONTS in load-fonts.ts. */
export const F = {
  display: "'Clash Display', Satoshi, sans-serif",
  body: 'Satoshi, Plus Jakarta Sans, system-ui, sans-serif',
};

export const tabular: CSSProperties = {fontVariantNumeric: 'tabular-nums'};

/** Seconds -> design frames (the 30 fps clock every timing is written in; see clock.ts). */
export const sec = (s: number) => Math.round(s * DESIGN_FPS);
