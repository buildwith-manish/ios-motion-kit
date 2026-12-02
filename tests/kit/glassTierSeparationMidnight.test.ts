import {describe, expect, it} from 'vitest';
import {contrastRatio, relativeLuminance, type Rgb} from '../../src/kit/qa/contrast';
import {glassRetention, mapChartFeatures} from '../../src/kit/qa/glassBackdrop';
import {backdropsOf, glassOver} from '../../src/kit/tokens/contrast';
import {rgba} from '../../src/kit/tokens/color';
import {light, midnight, mono} from '../../src/kit/tokens/themes';
import type {GlassTierName} from '../../src/kit/tokens/types';

/** Lightness ladder of the four midnight glass tiers over every worst-case backdrop. */
const LADDER: GlassTierName[] = ['chip', 'pill', 'card', 'sheet'];
/** Min luminance contrast between neighbouring tiers (was 1.004 over the bright orbs before the recipe change). */
const MIN_STEP = 1.1;

describe('midnight glass tier separation', () => {
  it(`each tier is lighter than the next down the ladder, by at least ${MIN_STEP}:1`, () => {
    for (const b of backdropsOf(midnight)) {
      const c = LADDER.map((t) => glassOver(midnight, t, b.rgb) as Rgb);
      for (let i = 0; i < c.length - 1; i++) {
        expect(relativeLuminance(c[i]), `${LADDER[i]} vs ${LADDER[i + 1]} over ${b.label}`).toBeGreaterThan(relativeLuminance(c[i + 1]));
        expect(contrastRatio(c[i], c[i + 1]), `${LADDER[i]} vs ${LADDER[i + 1]} over ${b.label}`).toBeGreaterThanOrEqual(MIN_STEP);
      }
    }
  });
  it('map and chart detail still reads through every tier (not a flat box): glassRetention >= 0.5', () => {
    for (const f of mapChartFeatures(midnight)) {
      for (const tier of LADDER) expect(glassRetention(midnight, tier, f.a, f.b), `${tier} over ${f.label}`).toBeGreaterThanOrEqual(0.5);
    }
  });
  it('tierFillGain is opt-in: gain 1 (chip) and the other themes keep their old fills', () => {
    expect(midnight.glass.chip.fillFrom).toBe(rgba('#FFFFFF', 0.14));
    expect(light.glass.chip.fillFrom).toBe(rgba('#FFFFFF', 0.14 * 3.8));
    expect(mono.glass.card.fillFrom).toBe(rgba('#FFFFFF', 0.16 * 0.85));
  });
});
