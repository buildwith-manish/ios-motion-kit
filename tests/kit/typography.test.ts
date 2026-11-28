import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {INTER_400, INTER_500, INTER_600, INTER_700, measureText, metricsForWeight, numberSize} from '../../src/kit/text';
import {KIT_FONT_FILES, kitFontCheckSpecs, kitFontError, kitFontLabel} from '../../src/kit/tokens/fonts';
import {TYPE_SCALE, TRACKING_TABLE, midnight, moneyFeatures, scaleStyle, trackingFor, typeScaleOf} from '../../src/kit/tokens';

const lint = JSON.parse(readFileSync('scripts/kit_layout_lint.config.json', 'utf8')) as {minText: number; minLabel: number; hero: {min: number; max: number}};
const rulesPath = '../../scripts/kit_font_check.mjs';
const load = async () => (await import(/* @vite-ignore */ rulesPath)) as {fontProblems: (s: unknown, o?: unknown) => string[]};

describe('type weights', () => {
  it('heroLight is weight 400, tracking -0.04, tabular; regular/bold unchanged', () => {
    expect(TYPE_SCALE.heroLight).toMatchObject({weight: 'light', tracking: -0.04, tabular: true});
    expect(midnight.weights).toEqual({regular: 600, bold: 700, light: 400, medium: 500});
    expect(scaleStyle(midnight, 'heroLight')).toMatchObject({fontWeight: 400, letterSpacing: '-0.04em'});
    expect(scaleStyle(midnight, 'hero').fontWeight).toBe(700);
    const bare = {...midnight, weights: {regular: 600, bold: 700}};
    expect(scaleStyle(bare, 'heroLight').fontWeight).toBe(400);
  });
  it('metricsForWeight picks the nearest shipped table', () => {
    expect([400, 500, 600, 700].map((w) => metricsForWeight(w))).toEqual([INTER_400, INTER_500, INTER_600, INTER_700]);
    expect(INTER_400.digit).toBeLessThan(INTER_500.digit);
  });
});

describe('type scale', () => {
  it('has the eight roles with sizes inside [min, max]', () => {
    expect(Object.keys(TYPE_SCALE).sort()).toEqual(['caption', 'figure', 'footnote', 'hero', 'heroLight', 'label', 'number', 'stat', 'title']);
    for (const t of Object.values(TYPE_SCALE)) { expect(t.size).toBeGreaterThanOrEqual(t.min); expect(t.size).toBeLessThanOrEqual(t.max); }
  });
  it('respects the layout-lint minimums', () => {
    for (const t of Object.values(TYPE_SCALE)) expect(t.min).toBeGreaterThanOrEqual(lint.minText);
    expect(TYPE_SCALE.label.min).toBeGreaterThanOrEqual(lint.minLabel);
    expect(TYPE_SCALE.hero.min).toBeGreaterThanOrEqual(lint.hero.min);
    expect(TYPE_SCALE.hero.max).toBeLessThanOrEqual(lint.hero.max);
  });
  it('is exposed by the theme and leaves the old roles alone', () => {
    expect(typeScaleOf(midnight)).toBe(TYPE_SCALE);
    expect(midnight.type.caption.size).toBe(24);
    expect(midnight.type.number.size).toBe(88);
  });
});

describe('numberSize', () => {
  it('returns max when it fits, shrinks when it does not, never leaves [min, max]', () => {
    expect(numberSize('$1', 2000, {min: 120, max: 200})).toBe(200);
    const s = numberSize('$1,234,567.89', 900, {min: 120, max: 200});
    expect(s).toBeGreaterThanOrEqual(120);
    expect(s).toBeLessThan(200);
    expect(measureText('$1,234,567.89', s, INTER_700, -0.02) * 1.03).toBeLessThanOrEqual(900 + 1e-6);
    expect(numberSize('$1,234,567.89', 10, {min: 120, max: 200})).toBe(120);
  });
  it('is monotonic in width and in text length', () => {
    expect(numberSize('$12,400', 1200, {min: 80, max: 200})).toBeGreaterThanOrEqual(numberSize('$12,400', 800, {min: 80, max: 200}));
    expect(numberSize('$12,400', 900, {min: 80, max: 200})).toBeGreaterThanOrEqual(numberSize('$1,212,400', 900, {min: 80, max: 200}));
  });
});

describe('font loading (pure parts)', () => {
  it('labels name family, weight and subset', () => {
    expect(KIT_FONT_FILES.map(kitFontLabel)).toEqual(['Inter 400 latin', 'Inter 400 latin-ext', 'Inter 500 latin', 'Inter 500 latin-ext', 'Inter 600 latin', 'Inter 600 latin-ext', 'Inter 700 latin', 'Inter 700 latin-ext']);
    expect(kitFontCheckSpecs()).toEqual(['400 16px "Inter"', '500 16px "Inter"', '600 16px "Inter"', '700 16px "Inter"']);
  });
  it('errors name the font and file', () => {
    const e = kitFontError(KIT_FONT_FILES[6], new Error('boom'));
    expect(e.message).toContain('Inter 700 latin');
    expect(e.message).toContain('inter-latin-700-normal.woff2');
    expect(e.message).toContain('boom');
  });
  it('fontProblems passes loaded Inter and flags fallbacks', async () => {
    const {fontProblems} = await load();
    const faces = [400, 500, 600, 700].map((w) => ({family: 'Inter', weight: String(w), status: 'loaded'}));
    expect(fontProblems({faces, used: [{family: 'Inter', weight: '700', count: 3, sample: 'x', loaded: true}]})).toEqual([]);
    expect(fontProblems({faces: [], used: []}).length).toBeGreaterThan(0);
    expect(fontProblems({faces: [{family: 'Inter', weight: '600', status: 'loaded'}, {family: 'Inter', weight: '700', status: 'error'}], used: []}).join('|')).toContain('Inter 700');
    expect(fontProblems({faces, used: [{family: 'Arial', weight: '400', count: 1, sample: 'x', loaded: true}]}).join('|')).toContain('Arial');
    expect(fontProblems({faces, used: [{family: 'Arial', weight: '400', count: 1, sample: 'x', loaded: true}]}, {allowFamilies: ['Arial']})).toEqual([]);
  });
});

describe('type polish', () => {
  it('trackingFor is monotonic, clamped, deterministic and matches the table', () => {
    const sizes = [8, 16, 32, 48, 64, 96, 128, 160, 200, 300];
    for (const w of [400, 500, 700]) {
      const v = sizes.map((x) => trackingFor(x, w));
      for (let i = 1; i < v.length; i++) expect(v[i]).toBeLessThanOrEqual(v[i - 1]);
      expect(trackingFor(8, w)).toBe(trackingFor(32, w));
      expect(trackingFor(300, w)).toBe(trackingFor(200, w));
      expect(trackingFor(96, w)).toBe(trackingFor(96, w));
    }
    expect(trackingFor(32)).toBeCloseTo(-0.01, 4);
    expect(trackingFor(200)).toBeCloseTo(-0.045, 4);
    expect(trackingFor(160, 400)).toBeLessThan(trackingFor(160, 700));
    expect(TRACKING_TABLE.length).toBeGreaterThan(3);
  });
  it('autoTracking is opt-in, only for hero/number/figure; default output unchanged', () => {
    for (const r of ['hero', 'number', 'figure', 'title', 'label'] as const) expect(scaleStyle(midnight, r).letterSpacing).toBe(`${TYPE_SCALE[r].tracking}em`);
    expect(scaleStyle(midnight, 'hero', {autoTracking: true}).letterSpacing).toBe(`${trackingFor(160, 700)}em`);
    expect(scaleStyle(midnight, 'title', {autoTracking: true}).letterSpacing).toBe('-0.02em');
    expect(scaleStyle(midnight, 'hero').fontFeatureSettings).toBe('"tnum" 1');
  });
  it('moneyFeatures and moneyCase', () => {
    expect(moneyFeatures()).toBe('"tnum" 1, "case" 1');
    expect(moneyFeatures({zero: true})).toBe('"tnum" 1, "case" 1, "zero" 1');
    expect(scaleStyle(midnight, 'figure', {moneyCase: true}).fontFeatureSettings).toBe('"tnum" 1, "case" 1');
  });
  it('numberSize with autoTracking fits and stays within bounds', () => {
    const a = numberSize('$12,400', 900, {min: 80, max: 200, autoTracking: true});
    expect(a).toBeGreaterThanOrEqual(80); expect(a).toBeLessThanOrEqual(200);
    expect(measureText('$12,400', a, INTER_700, trackingFor(a, 700)) * 1.03).toBeLessThanOrEqual(900 + 1e-6);
    expect(numberSize('$12,400', 900, {min: 80, max: 200})).toBe(numberSize('$12,400', 900, {min: 80, max: 200, autoTracking: false}));
  });
  it('font check: weights 400/500 need an exact loaded face; heroLight must render Inter 400', async () => {
    const {fontProblems} = await load();
    const face = (w: number, status = 'loaded') => ({family: 'Inter', weight: String(w), status});
    const all = [400, 500, 600, 700].map((w) => face(w));
    const use = (w: string) => ({family: 'Inter', weight: w, count: 1, sample: '$1', loaded: true});
    expect(fontProblems({faces: all, used: [use('400'), use('500')], roles: [{role: 'heroLight', expect: 400, family: 'Inter', weight: '400', loaded: true}]})).toEqual([]);
    // document.fonts.check() is true with no matching face: the rule must still flag it
    expect(fontProblems({faces: [face(600), face(700)], used: [use('400')]}).join('|')).toContain('no loaded face has that weight');
    expect(fontProblems({faces: all, used: [], roles: [{role: 'heroLight', expect: 400, family: 'Inter', weight: '700', loaded: true}]}).join('|')).toContain('expected 400');
    expect(fontProblems({faces: all, used: [], roles: [{role: 'heroLight', expect: 400, family: 'Arial', weight: '400', loaded: true}]}).join('|')).toContain('not Inter');
    expect(fontProblems({faces: [face(400, 'error'), face(500), face(600), face(700)], used: []}).join('|')).toContain('Inter 400');
  });
});
