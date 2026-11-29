import {describe, expect, it} from 'vitest';
import {BRAND_TONES, hashId, paletteIndex, tileForeground, tileTone} from '../../src/kit/ui/BrandTiles';
import {parseColor, ratio, over, requiredRatio} from '../../src/kit/tokens/contrast';
import {toneColor} from '../../src/kit/dataviz/common';
import {midnight, light, mono} from '../../src/kit/tokens/themes';

const THEMES = {midnight, light, mono};

describe('hashId / paletteIndex', () => {
  it('is deterministic: same id -> same hash every call', () => {
    expect(hashId('San Francisco')).toBe(hashId('San Francisco'));
    expect(hashId('CA')).toBe(hashId('CA'));
  });

  it('differs for different ids (no trivial collisions among a small sample)', () => {
    const ids = ['CA', 'TX', 'NY', 'FL', 'WA', 'Acme Corp', 'san-francisco', 'austin'];
    const hashes = new Set(ids.map(hashId));
    expect(hashes.size).toBe(ids.length);
  });

  it('paletteIndex is always within [0, length)', () => {
    const ids = ['a', 'bb', 'ccc', 'San Francisco', 'CA', 'TX', '', '12345', 'Company Name Inc.'];
    for (const id of ids) {
      for (const len of [1, 3, 4, 7]) {
        const i = paletteIndex(id, len);
        expect(i).toBeGreaterThanOrEqual(0);
        expect(i).toBeLessThan(len);
      }
    }
  });

  it('tileTone is stable and always one of BRAND_TONES', () => {
    for (const id of ['CA', 'TX', 'NY', 'Acme']) {
      const t = tileTone(id);
      expect(BRAND_TONES).toContain(t);
      expect(tileTone(id)).toBe(t);
    }
  });
});

describe('tileForeground contrast', () => {
  it('every palette tone, in every theme, passes the kit contrast function at the label floor (36px bold)', () => {
    const required = requiredRatio(36, true);
    for (const [, theme] of Object.entries(THEMES)) {
      for (const tone of BRAND_TONES) {
        const bg = parseColor(toneColor(theme, tone));
        const bgRGB = bg.a < 1 ? over(bg.rgb, bg.a, [0, 0, 0]) : bg.rgb;
        const fgToken = tileForeground(theme, tone, 36, true);
        const fg = parseColor(fgToken);
        const fgRGB = fg.a < 1 ? over(fg.rgb, fg.a, bgRGB) : fg.rgb;
        expect(ratio(fgRGB, bgRGB)).toBeGreaterThanOrEqual(required);
      }
    }
  });

  it('is a pure function: same theme/tone/size -> same token', () => {
    expect(tileForeground(midnight, 'accent', 36, true)).toBe(tileForeground(midnight, 'accent', 36, true));
  });
});
