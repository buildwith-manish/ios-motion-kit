import {describe, expect, it} from 'vitest';
import {CHART_SKINS} from '../../src/kit/charts/skins';
import {LAYOUT_NAMES} from '../../src/kit/layouts/types';
import {STYLE_PACK_NAMES} from '../../src/kit/styles/packs';
import {GALLERY_BEAT_SECONDS, GALLERY_CHARTS, appleAssetNames, findHardCodedColors, galleryBeatFrames, galleryCells, galleryFrames, galleryTimes, iosDomFindings, iosSourceFindings, iosTable, isChromatic, isHardCodedColor, parseCssColor, sceneAccentFindings, styleCheck} from '../../src/kit/gallery/pure';

describe('gallery matrix', () => {
  const cells = galleryCells();
  it('covers every pack, skin, chart type and layout once', () => {
    expect(cells).toHaveLength(STYLE_PACK_NAMES.length + CHART_SKINS.length + GALLERY_CHARTS.length + LAYOUT_NAMES.length);
    expect(new Set(cells.map((c) => c.id)).size).toBe(cells.length);
    for (const p of STYLE_PACK_NAMES) expect(cells.some((c) => c.axis === 'pack' && c.pack === p)).toBe(true);
    for (const s of CHART_SKINS) expect(cells.some((c) => c.axis === 'skin' && c.skin === s)).toBe(true);
    for (const l of LAYOUT_NAMES) expect(cells.some((c) => c.axis === 'layout' && c.layout === l && c.view === 'layout')).toBe(true);
  });
  it('is deterministic with one increasing review time per cell inside its beat', () => {
    expect(galleryCells()).toEqual(cells);
    const t = galleryTimes();
    expect(t).toHaveLength(cells.length);
    t.forEach((x, i) => { expect(x).toBeGreaterThan(i * GALLERY_BEAT_SECONDS); expect(x).toBeLessThan((i + 1) * GALLERY_BEAT_SECONDS); });
    expect(galleryFrames(30)).toBe(cells.length * galleryBeatFrames(30));
  });
});

describe('style check', () => {
  const ok = {version: 1, name: 'x', format: 'shorts', look: 'systemDarkIndigo', skin: 'flat', typeSystem: 'ios', scenes: [{id: 'a', type: 'hook', duration: 3, layout: 'hero', props: {title: 'T'}}]};
  it('accepts a consistent project', () => expect(styleCheck(ok, 'p.json')).toEqual([]));
  it('lists valid values for unknown names', () => {
    const r = styleCheck({...ok, look: 'neon', skin: 'chrome', scenes: [{id: 'a', type: 'hook', layout: 'wide', props: {textStyle: 'huge'}}], typeSystem: 'sf'}, 'p.json');
    const msg = r.map((i) => `${i.file}: ${i.path}: ${i.message}`);
    expect(msg.some((m) => m.startsWith('p.json: look: unknown look "neon" (valid: ') && m.includes('systemDark'))).toBe(true);
    expect(msg.some((m) => m.startsWith('p.json: skin: unknown skin "chrome" (valid: ') && m.includes('glass'))).toBe(true);
    expect(msg.some((m) => m.startsWith('p.json: scenes[0].layout: unknown layout "wide"'))).toBe(true);
    expect(msg.some((m) => m.startsWith('p.json: scenes[0].props.textStyle: unknown text style "huge"'))).toBe(true);
    expect(msg.some((m) => m.startsWith('p.json: typeSystem: unknown type system'))).toBe(true);
    expect(r.every((i) => i.level === 'error')).toBe(true);
  });
  it('warns on more than one pack and more than two skins', () => {
    const r = styleCheck({...ok, scenes: [{id: 'a', type: 'hook', props: {look: 'money', skin: 'outline'}}, {id: 'b', type: 'hook', skin: 'glass'}]}, 'p.json');
    expect(r.filter((i) => i.level === 'warn').map((i) => i.path).sort()).toEqual(['look', 'skin']);
  });
  it('warns on hard-coded colours, also inside a look override', () => {
    const r = styleCheck({...ok, look: {extends: 'systemDark', overrides: {accent: '#ff8800'}}, scenes: [{id: 'a', type: 'hook', props: {tint: 'rgb(1, 2, 3)'}}]}, 'p.json');
    expect(r.filter((i) => i.message.startsWith('hard-coded colour')).map((i) => i.path)).toEqual(['look.overrides.accent', 'scenes[0].props.tint']);
  });
  it('tells colours from text', () => {
    expect(isHardCodedColor('#fff')).toBe(true);
    expect(isHardCodedColor('hsl(10 20% 30%)')).toBe(true);
    expect(isHardCodedColor('Top #1 cities')).toBe(false);
    expect(findHardCodedColors({a: ['#123456']})).toEqual(['a[0]']);
  });
  it('accepts the default layout name', () => expect(styleCheck({...ok, scenes: [{id: 'a', type: 'hook', layout: 'default'}]}, 'p.json')).toEqual([]));
});

describe('ios source rules', () => {
  const rules = (src: string) => iosSourceFindings(src, 'f.ts').map((f) => f.rule);
  it('passes clean code', () => expect(rules("const s = {fontFamily: 'Inter, sans-serif', fontWeight: 600, borderRadius: 12 * u};")).toEqual([]));
  it('flags other fonts, serif and mono', () => {
    expect(rules("x = {fontFamily: 'Georgia, serif'}")).toContain('fonts');
    expect(rules('x = {fontFamily: "Roboto Mono"}')).toContain('fonts');
    expect(rules("x = {fontFamily: theme.fonts.body}")).toEqual([]);
  });
  it('flags weights outside 400-700', () => {
    expect(rules('x = {fontWeight: 800}')).toEqual(['weights']);
    expect(rules("x = {fontWeight: 'black'}")).toEqual(['weights']);
    expect(rules('x = {fontWeight: 300}')).toEqual(['weights']);
    expect(rules('x = {fontWeight: 700}')).toEqual([]);
  });
  it('flags linear easing, glow, confetti, Apple assets, raw radius, thick borders', () => {
    expect(rules('const e = Easing.linear;')).toEqual(['easing']);
    expect(rules("x = {transition: 'opacity 1s linear'}")).toEqual(['easing']);
    expect(rules('const glow = 3;')).toEqual(['effects']);
    expect(rules('<Confetti />')).toEqual(['effects']);
    expect(rules("fontFamily: '-apple-system'")).toContain('apple');
    expect(rules('x = {borderRadius: 24}')).toEqual(['radius']);
    expect(rules('x = {borderWidth: 4}')).toEqual(['hairline']);
  });
  it('ignores comments and lint-allow lines', () => {
    expect(rules('// glow here\n/* Easing.linear */\nconst a = 1;')).toEqual([]);
    expect(rules('const glow = 1; // lint-allow')).toEqual([]);
  });
  it('spots Apple asset file names', () => expect(appleAssetNames(['inter.woff2', 'SF-Pro-Display.otf', 'apple_logo.svg'])).toEqual(['SF-Pro-Display.otf', 'apple_logo.svg']));
});

describe('ios dom rules and table', () => {
  const ctx = {hairlineMax: 3, allowedColors: ['#0a84ff', 'rgb(48, 209, 88)']};
  const clean = {used: [{family: 'Inter', weight: '600', count: 3, sample: 'x'}, {family: 'Inter Display', weight: '700', count: 1, sample: 'y'}], numbers: [{text: '$3,250', tabular: true}], borders: [{width: 1, sample: 'card'}], glows: [], textColors: [{color: 'rgb(255, 255, 255)', count: 4, sample: 'x'}, {color: 'rgb(10, 132, 255)', count: 1, sample: 'a'}]};
  it('passes a clean scene', () => expect(iosDomFindings(clean, ctx)).toEqual([]));
  it('reports each broken rule', () => {
    const r = iosDomFindings({used: [{family: 'Georgia', weight: '800', count: 1, sample: 'z'}], numbers: [{text: '12', tabular: false}], borders: [{width: 6, sample: 'card'}], glows: [{sample: 'ring'}], textColors: [{color: 'rgb(255, 0, 200)', count: 2, sample: 'q'}]}, ctx);
    expect(r.map((f) => f.rule).sort()).toEqual(['accent', 'fonts', 'glow', 'hairline', 'tabular', 'weights']);
  });
  it('accepts gain/loss colours and ignores greys and transparent text', () => {
    expect(iosDomFindings({...clean, textColors: [{color: 'rgb(48, 209, 88)', count: 1, sample: 'g'}, {color: 'rgb(142, 142, 147)', count: 1, sample: 'h'}, {color: 'rgba(255, 0, 0, 0)', count: 1, sample: 'i'}]}, ctx)).toEqual([]);
  });
  it('treats tints of the accent as the accent, other hues as a second accent', () => {
    const t = (color: string) => iosDomFindings({...clean, textColors: [{color, count: 1, sample: 'x'}]}, ctx).map((f) => f.rule);
    expect(t('rgb(163, 209, 255)')).toEqual([]);
    expect(t('rgb(10, 80, 160)')).toEqual([]);
    expect(t('rgb(255, 159, 10)')).toEqual(['accent']);
  });
  it('parses colours', () => {
    expect(parseCssColor('#0a84ff')).toEqual([10, 132, 255, 1]);
    expect(parseCssColor('rgba(1, 2, 3, 0.5)')).toEqual([1, 2, 3, 0.5]);
    expect(parseCssColor('red')).toBeUndefined();
    expect(isChromatic([128, 128, 128])).toBe(false);
    expect(isChromatic([255, 0, 200])).toBe(true);
  });
  it('flags a scene with two accents', () => {
    const p = {look: 'systemDark', scenes: [{id: 'a', props: {accent: '#111111', accentAlt: '#222222'}}, {id: 'b', props: {accent: '#111111'}}]};
    const r = sceneAccentFindings(p, 'p.json');
    expect(r).toHaveLength(1);
    expect(r[0].file).toBe('p.json: scenes[0]');
  });
  it('builds a per-scene table', () => {
    const t = iosTable([{scene: 'a', label: 'a', failed: {}}, {scene: 'b', label: 'b', failed: {tabular: ['n']}}]).split('\n');
    expect(t[0]).toContain('| scene |');
    expect(t[2]).toMatch(/\| a \|.*\| PASS \|$/);
    expect(t[3]).toMatch(/\| b \|.*FAIL.*\| FAIL \|$/);
  });
});
