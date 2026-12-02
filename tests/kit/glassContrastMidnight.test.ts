import {describe, expect, it} from 'vitest';
import {measureTextContrast, type GlyphPixel, type Rgb} from '../../src/kit/qa/contrast';
import {backdropsOf, glassOver, parseColor, over} from '../../src/kit/tokens/contrast';
import {midnight} from '../../src/kit/tokens/themes';
import type {GlassTierName} from '../../src/kit/tokens/types';

/** Pixel-tool check (measureTextContrast, the same maths the CI scripts use) of midnight text on its card and sheet tiers over every worst-case backdrop. */
const ROLES = ['primary', 'secondary', 'tertiary'] as const;
const TIERS: GlassTierName[] = ['card', 'sheet'];

const measure = (tier: GlassTierName, role: (typeof ROLES)[number]) => {
  const css = midnight.colors.text[role];
  const fg = parseColor(css).rgb;
  return backdropsOf(midnight).map((b) => {
    const behindRgb = glassOver(midnight, tier, b.rgb);
    const behind = behindRgb as Rgb;
    const shown = over(fg, 1, behindRgb) as Rgb;
    // A solid block of glyph pixels (the declared colour fully covers the backdrop).
    const pixels: GlyphPixel[] = Array.from({length: 16}, () => ({shown, behind}));
    return {backdrop: b.label, m: measureTextContrast(pixels, `rgb(${fg.join(', ')})`, 1)};
  });
};

describe('midnight glass text contrast (pixel tools)', () => {
  for (const tier of TIERS) {
    for (const role of ROLES) {
      it(`${role} text on ${tier} passes 4.5:1 over every backdrop`, () => {
        for (const {backdrop, m} of measure(tier, role)) {
          expect(m, backdrop).not.toBeNull();
          expect(m!.method).toBe('declared');
          expect(m!.ratio, `${tier}/${role}/${backdrop}`).toBeGreaterThanOrEqual(4.5);
        }
      });
    }
  }
});
