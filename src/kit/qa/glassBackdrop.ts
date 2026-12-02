/** Pure check for "does glass turn into a flat grey box": how much of a backdrop's detail survives behind a glass tier. No React, no Node APIs. */
import {glassOver, parseColor, over, type RGB} from '../tokens/contrast';
import type {GlassTierName, Theme} from '../tokens/types';
import {contrastRatio, type Rgb} from './contrast';

/**
 * Share of a feature's contrast that survives behind a glass tier, in log space: ln(contrast after) / ln(contrast before).
 * 1 = the feature reads as clearly as on the bare backdrop, 0 = it is gone (a flat box). `a` and `b` are the two backdrop colours
 * the feature separates (land / water, a chart line / the canvas), each already blurred to its local average.
 * @example glassRetention(theme, 'card', land, water) // 0.62
 */
export const glassRetention = (theme: Theme, tier: GlassTierName, a: RGB, b: RGB): number => {
  const before = contrastRatio(a as Rgb, b as Rgb);
  if (before <= 1.0001) return 1;
  const after = contrastRatio(glassOver(theme, tier, a) as Rgb, glassOver(theme, tier, b) as Rgb);
  return Math.log(after) / Math.log(before);
};

/** A pair of backdrop colours for a real scene, with a label for the report. */
export interface BackdropFeature {
  label: string;
  a: RGB;
  b: RGB;
}

/**
 * Features of the real map and chart demo scenes, built from the theme only (the colours MapCanvas and Chart draw):
 * land over water, the highlighted region over land, a chart series line over the canvas, a second series over the canvas.
 * Strokes are alpha-blended over land the way the renderer does.
 * @example mapChartFeatures(theme).map((f) => f.label)
 */
export const mapChartFeatures = (theme: Theme): BackdropFeature[] => {
  const c = theme.colors;
  const px = (hex: string): RGB => parseColor(hex).rgb;
  const land = px(c.background.base);
  const water = px(c.background.deep);
  const hl = parseColor(c.accent);
  return [
    {label: 'land / water', a: land, b: water},
    {label: 'highlighted region / land', a: over(hl.rgb, 0.28, land), b: land},
    {label: 'tint.a line / canvas', a: px(c.tint.a), b: land},
    {label: 'accent line / canvas', a: px(c.accent), b: land},
  ];
};
