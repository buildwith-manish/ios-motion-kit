import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {BADGE_ZONE, FACE_CROPS, THUMB_LAYOUTS, THUMB_LINT, cropStyle, fillFormula, fitThumbText, formulasFor, gainLoss, isRiskyTemplate, layoutSlots, lintThumb, makeVariants, outlineFilter, RISKY_PHRASES, seriesGuard, similarity, thumbColors, variantProblems, withAccent, wordCount, type FormulaLibrary, type Slot, type ThumbSpec} from '../../src/kit/brand/thumbLab';
import {channelTheme, SAMPLE_PACK} from '../../src/kit/brand/channelPack';

const lab = JSON.parse(readFileSync('src/kit/brand/sample.thumblab.json', 'utf8')) as {thumbs: ThumbSpec[]};
const lib = JSON.parse(readFileSync('src/kit/brand/formulas.json', 'utf8')) as FormulaLibrary;
const previewPath = '../../scripts/kit_thumb_preview.mjs';
const pngPath = 'pngjs';
type Img = {width: number; height: number; data: Uint8Array};
const dark = channelTheme(SAMPLE_PACK, 'dark'), light = channelTheme(SAMPLE_PACK, 'light');
const colors = thumbColors(dark);
const rules = (slots: Slot[], strict = false, c = colors) => lintThumb(slots, c, {strict}).map((f) => f.rule).sort();
const slot = (o: Partial<Slot>): Slot => ({name: 's', kind: 'text', box: {left: 0, top: 0, right: 100, bottom: 100}, focal: false, words: false, ...o});
const specs = (): ThumbSpec[] => lab.thumbs;

describe('thumb layouts', () => {
  it('has the five named layouts, each in the sample project', () => expect([...new Set(specs().map((s) => s.layout))].sort()).toEqual([...THUMB_LAYOUTS].sort()));
  it('every layout (and face crop) keeps the badge zone clear and is deterministic', () => {
    for (const s of specs()) for (const crop of FACE_CROPS) {
      const spec = {...s, ...(s.face ? {face: {...s.face, crop}} : {})};
      const slots = layoutSlots(spec);
      expect(slots).toEqual(layoutSlots(spec));
      expect(rules(slots).filter((r) => r === 'badge-zone')).toEqual([]);
    }
  });
  it('sample thumbnails are lint-clean in strict mode on dark and light', () => {
    for (const s of specs()) for (const t of [dark, light]) expect(lintThumb(layoutSlots(s), thumbColors(withAccent(t, s.accent)), {strict: true})).toEqual([]);
  });
  it('slots are data-driven: text changes the lines, optional slots appear only with data', () => {
    const base: ThumbSpec = {layout: 'faceNumber', number: '$9', headline: 'A B', face: {crop: 'tight'}};
    expect(layoutSlots(base).some((s) => s.name === 'badge')).toBe(false);
    expect(layoutSlots({...base, badge: {value: 5}}).some((s) => s.name === 'badge')).toBe(true);
    expect(layoutSlots({layout: 'timelineStrip', headline: 'X', ticks: ['1', '2', '3', '4']}).filter((s) => s.name.startsWith('tick'))).toHaveLength(4);
  });
  it('fitThumbText wraps to two lines when that gives a bigger font', () => {
    const one = fitThumbText('RENT COSTS MORE', 600, 200, 200, 1), two = fitThumbText('RENT COSTS MORE', 600, 200, 200, 2);
    expect(two.fontPx).toBeGreaterThan(one.fontPx); expect(two.lines).toHaveLength(2);
  });
});

describe('thumb lint', () => {
  it('words: 4 pass, 5 warn; numbers count as one word', () => {
    expect(rules([slot({words: true, lines: ['ONE TWO', 'THREE $4,820']})])).toEqual([]);
    expect(rules([slot({words: true, lines: ['ONE TWO', 'THREE FOUR FIVE']})])).toEqual(['words']);
    expect(wordCount('$4,820 — A MONTH?')).toBe(3);
  });
  it('focal: 3 pass, 4 warn', () => {
    const f = (n: number) => Array.from({length: n}, () => slot({focal: true}));
    expect(rules(f(3))).toEqual([]); expect(rules(f(4))).toEqual(['focal']);
  });
  it('text height at 168 px wide: font px * 168/1280 must reach the minimum', () => {
    const px = Math.ceil(THUMB_LINT.minTextPx / (168 / 1280));
    expect(rules([slot({lines: ['A'], fontPx: px})])).toEqual([]);
    expect(rules([slot({lines: ['A'], fontPx: px - 3})])).toEqual(['text-height']);
  });
  it('contrast: low ratio flagged, accent text on accent uses onAccent', () => {
    const weak = {...colors, text: '#444444'};
    expect(rules([slot({lines: ['A'], fontPx: 120, ink: 'text'})], false, weak)).toEqual(['contrast']);
    expect(rules([slot({lines: ['A'], fontPx: 120, ink: 'onAccent', surface: 'accent'})])).toEqual([]);
  });
  it('face size at 168 px: too small warns', () => {
    const face = (h: number) => slot({kind: 'face', box: {left: 0, top: 0, right: h, bottom: h}});
    expect(rules([face(300)])).toEqual([]); expect(rules([face(150)])).toEqual(['face-size']);
  });
  it('badge zone: any slot touching it is flagged, touching only at the edge is not', () => {
    expect(rules([slot({box: {left: 1000, top: 600, right: 1100, bottom: 700}})])).toEqual(['badge-zone']);
    expect(rules([slot({box: {left: 900, top: 600, right: BADGE_ZONE.left, bottom: 720}})])).toEqual([]);
  });
  it('warns by default, errors with strict', () => {
    const bad = [slot({focal: true}), slot({focal: true}), slot({focal: true}), slot({focal: true})];
    expect(new Set(lintThumb(bad, colors).map((f) => f.level))).toEqual(new Set(['warn']));
    expect(new Set(lintThumb(bad, colors, {strict: true}).map((f) => f.level))).toEqual(new Set(['error']));
  });
});

describe('gain / loss badge', () => {
  it('sign and arrow carry the meaning, not colour', () => {
    expect(gainLoss(12.5)).toMatchObject({tone: 'gain', sign: '+', arrow: 'up', text: '+12.5%'});
    expect(gainLoss(-3, '$')).toMatchObject({tone: 'loss', sign: '−', arrow: 'down', text: '−$3'});
    expect(gainLoss(0)).toMatchObject({tone: 'flat', sign: '', arrow: 'flat', text: '0%'});
    expect(gainLoss(1200, '$').text).toBe('+$1,200');
  });
});

describe('variants and series guard', () => {
  const base = specs()[0]!;
  it('makes 3 different versions: base, headline, crop + accent', () => {
    const v = makeVariants(base);
    expect(v.map((x) => x.id)).toEqual(['a', 'b', 'c']);
    expect(v[1]!.spec.headline).toBe('PAID MOST'); expect(v[1]!.spec.face).toEqual(base.face);
    expect(v[2]!.spec.face!.crop).not.toBe(base.face!.crop); expect(v[2]!.spec.accent).toBe('#FFB020'); expect(v[2]!.changed).toEqual(['crop', 'accent']);
    expect(variantProblems(v)).toEqual([]);
    expect(makeVariants(base)).toEqual(v);
  });
  it('needs an alternative headline; flags identical versions', () => {
    expect(() => makeVariants({...base, variants: {}})).toThrow(RangeError);
    const v = makeVariants(base); v[1] = {...v[1]!, spec: v[0]!.spec};
    expect(variantProblems(v)).toHaveLength(1);
  });
  it('similarity: layout 0.4 + accent 0.3 + face crop 0.3', () => {
    const a: ThumbSpec = {layout: 'versus', accent: '#3DF0A8'};
    expect(similarity(a, a).score).toBe(1);
    expect(similarity(a, {layout: 'question', accent: '#FF0000', face: {crop: 'tight'}}).score).toBe(0);
    expect(similarity(a, {layout: 'versus', accent: '#FF0000'}).score).toBe(0.7);
  });
  it('series guard warns on near-duplicates among the last 3, errors with strict', () => {
    const a: ThumbSpec = {id: 'old', layout: 'faceNumber', accent: '#3DF0A8', face: {crop: 'medium'}};
    const dup: ThumbSpec = {id: 'new', layout: 'faceNumber', accent: '#3DF0A9', face: {crop: 'medium'}, headline: 'DIFFERENT TEXT'};
    expect(seriesGuard([a, dup])).toMatchObject([{a: 'old', b: 'new', score: 1, level: 'warn'}]);
    expect(seriesGuard([a, dup], {strict: true})[0]!.level).toBe('error');
    expect(seriesGuard([dup, {layout: 'versus', accent: '#FF0000', id: 'x'}, {layout: 'question', accent: '#00FF00', id: 'y'}])).toEqual([]);
    expect(seriesGuard([a, {layout: 'versus', accent: '#000000', id: 'x'}, {layout: 'question', accent: '#111111', id: 'y'}, dup])).toEqual([]);
  });
});

describe('formula library', () => {
  const fill = {N: '$4,820', X: 'RENT'};
  it('every entry (risky ones too) passes the word-count lint once filled', () => {
    for (const f of lib.formulas) expect(wordCount(fillFormula(f.template, fill)), f.id).toBeLessThanOrEqual(THUMB_LINT.maxWords);
  });
  it('risky phrases are excluded by default, opt-in with includeRisky', () => {
    for (const n of ['finance', 'data'] as const) {
      const safe = formulasFor(lib, n);
      expect(safe.length).toBeGreaterThan(2);
      for (const f of safe) { expect(f.risky).toBeFalsy(); expect(isRiskyTemplate(f.template)).toBe(false); }
      expect(formulasFor(lib, n, {includeRisky: true}).length).toBeGreaterThan(safe.length);
    }
    for (const p of RISKY_PHRASES) expect(lib.formulas.some((f) => f.template.toUpperCase().includes(p) && f.risky), p).toBe(true);
    expect(fillFormula('[N] FOR [X] [N]', fill)).toBe('$4,820 FOR RENT $4,820');
  });
});

describe('face cutout helpers and previews', () => {
  it('outline is a crisp four-way drop-shadow, no blur', () => {
    const f = outlineFilter('#fff', 2);
    expect(f.match(/drop-shadow/g)).toHaveLength(4); expect(f).not.toMatch(/blur/); expect(f).toContain('2px 0px 0 #fff');
    expect(cropStyle('tight').scale).toBeGreaterThan(cropStyle('wide').scale);
  });
  it('withAccent keeps the accent fill and makes the text colour readable', () => {
    const t = withAccent(light, '#FFB020');
    expect(t.colors.accent).toBe('#FFB020'); expect(t.colors.accentText).not.toBe('#FFB020'); expect(withAccent(light)).toBe(light);
  });
  it('downscale to 168 wide and grayscale', async () => {
    const {downscale, grayscale} = (await import(/* @vite-ignore */ previewPath)) as {downscale: (p: Img, w?: number) => Img; grayscale: (p: Img) => Img};
    const {PNG} = (await import(/* @vite-ignore */ pngPath)) as {PNG: new (o: {width: number; height: number}) => Img};
    const src = new PNG({width: 1280, height: 720});
    for (let y = 0; y < 720; y++) for (let x = 0; x < 1280; x++) { const i = (y * 1280 + x) * 4; const on = x < 640; src.data[i] = on ? 255 : 0; src.data[i + 1] = 0; src.data[i + 2] = 0; src.data[i + 3] = 255; }
    const small = downscale(src, 168);
    expect([small.width, small.height]).toEqual([168, 95]);
    expect(small.data[0]).toBe(255); expect(small.data[(167) * 4]).toBe(0);
    const g = grayscale(small);
    expect(g.data[0]).toBe(54); expect(g.data[1]).toBe(54); expect(g.data[2]).toBe(54);
  });
});
