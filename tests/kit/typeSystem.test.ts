import {existsSync, readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {CANVAS, midnight, createTheme} from '../../src/kit/tokens';
import {KIT_TYPE_FONT_FILES, kitFontLabel, kitTypeFontCheckSpecs, KIT_FONT_FILES} from '../../src/kit/tokens/fonts';
import {INTER_700, INTER_DISPLAY_400, INTER_DISPLAY_700, NUNITO_700, measureText, metricsForFace, metricsForTheme, metricsForWeight} from '../../src/kit/text';
import {DISPLAY_MIN_PT, IOS_TEXT_STYLES, IOS_TEXT_STYLE_NAMES, KINETIC_VARIANT_NAMES, SETTLE_EXTRA_EM, TEXT_STYLE_NAMES, applyTypeSystem, bestFace, cascadeEnd, cascadeWordState, cascadeWords, faceForPt, fitKinetic, formatTypeIssue, iosFamily, iosTextStyle, iosTracking, numberStyle, roundedStyle, roundedTextWidth, textStyleByName, timerText, trackingSettleState, validateKineticSpec, validateTextStyleName, validateTypeSystem} from '../../src/kit/type';
import {TYPE_REGISTRY} from '../../src/kit/project/registries/type';
import {unknownNameMessage} from '../../src/kit/project/registries';

const theme = createTheme({canvas: CANVAS.landscape30});
const SAMPLES = ['$1,248,900', 'Housing costs outpaced wages', '+12.4%', 'Net worth', 'Quarterly revenue by region', '1,248', 'Saved $48,250 this year'];

describe('iOS text-style scale', () => {
  it('has the ten styles, descending in size, all at or above the 28 px text floor', () => {
    expect(IOS_TEXT_STYLE_NAMES).toHaveLength(10);
    const sizes = IOS_TEXT_STYLE_NAMES.map((n) => IOS_TEXT_STYLES[n].size);
    expect([...sizes].sort((a, b) => b - a)).toEqual(sizes);
    for (const s of sizes) expect(s).toBeGreaterThanOrEqual(28);
  });
  it('headlines are semibold at most (no weight above 700, none bold), Display from 20 pt', () => {
    for (const n of IOS_TEXT_STYLE_NAMES) {
      const css = iosTextStyle(theme, n);
      expect(css.fontWeight as number).toBeLessThanOrEqual(700);
      expect(IOS_TEXT_STYLES[n].face).toBe(IOS_TEXT_STYLES[n].pt >= DISPLAY_MIN_PT ? 'display' : 'text');
    }
    for (const n of ['largeTitle', 'title1', 'title2', 'title3', 'headline'] as const) expect(iosTextStyle(theme, n).fontWeight).toBe(600);
    expect(iosTextStyle(theme, 'body').fontWeight).toBe(400);
    expect(faceForPt(19.9)).toBe('text');
    expect(faceForPt(20)).toBe('display');
    expect(String(iosTextStyle(theme, 'largeTitle').fontFamily)).toMatch(/^"Inter Display"/);
    expect(iosTextStyle(theme, 'body').fontFamily).toBe(theme.fonts.body);
  });
  it('tracking gets tighter as size grows, across both faces', () => {
    const rows = IOS_TEXT_STYLE_NAMES.map((n) => ({size: IOS_TEXT_STYLES[n].size, em: iosTracking(IOS_TEXT_STYLES[n].size, IOS_TEXT_STYLES[n].face, 600)})).sort((a, b) => a.size - b.size);
    for (let i = 1; i < rows.length; i++) expect(rows[i].em).toBeLessThanOrEqual(rows[i - 1].em + 1e-9);
    expect(iosTracking(200, 'display', 600)).toBeLessThan(iosTracking(52, 'display', 600));
    expect(iosTracking(30, 'text')).toBeGreaterThan(0);
  });
  it('scale multiplies the size by unit', () => {
    const t = createTheme({canvas: CANVAS.vertical30});
    expect(iosTextStyle(t, 'title1', {scale: 0.5}).fontSize).toBeCloseTo(36);
  });
});

describe('typeSystem opt-in', () => {
  it('undefined returns the same theme object; ios prefixes Inter Display and keeps the rest', () => {
    expect(applyTypeSystem(midnight)).toBe(midnight);
    const t = applyTypeSystem(midnight, 'ios');
    expect(t.typeSystem).toBe('ios');
    expect(t.fonts.display.startsWith('"Inter Display", "Inter"')).toBe(true);
    expect(t.fonts.body).toBe(midnight.fonts.body);
    expect(applyTypeSystem(t, 'ios').fonts.display).toBe(t.fonts.display);
    expect(iosFamily(midnight, 'display')).toContain('"Inter"');
  });
  it('width tables follow the face; existing themes keep Inter', () => {
    expect(metricsForTheme(midnight, 700)).toBe(metricsForWeight(700));
    expect(metricsForTheme(applyTypeSystem(midnight, 'ios'), 700)).toBe(INTER_DISPLAY_700);
    expect(metricsForTheme(applyTypeSystem(midnight, 'ios'), 700, 'body')).toBe(INTER_700);
    expect(metricsForFace('display', 400)).toBe(INTER_DISPLAY_400);
    expect(metricsForFace('rounded', 700)).toBe(NUNITO_700);
  });
  it('Display is never wider than the text face for the sample strings (so it only helps the fit)', () => {
    for (const w of [400, 500, 600, 700]) for (const s of SAMPLES) {
      const c = bestFace(s, w);
      expect(c.displayEm).toBeLessThanOrEqual(c.textEm + 1e-9);
      expect(c.face).toBe('display');
    }
    expect(measureText('Quarterly revenue', 100, INTER_DISPLAY_700)).toBeLessThan(measureText('Quarterly revenue', 100, INTER_700));
  });
});

describe('fonts bundled for the type system', () => {
  it('lists Inter Display 400..700 (latin + latin-ext) and Nunito 600/700, all present with license files', () => {
    expect(KIT_TYPE_FONT_FILES.map(kitFontLabel)).toContain('Inter Display 700 latin-ext');
    expect(KIT_TYPE_FONT_FILES.map(kitFontLabel)).toContain('Nunito 600 latin');
    expect(kitTypeFontCheckSpecs()).toEqual(['400 16px "Inter Display"', '500 16px "Inter Display"', '600 16px "Inter Display"', '700 16px "Inter Display"', '600 16px "Nunito"', '700 16px "Nunito"']);
    for (const f of KIT_TYPE_FONT_FILES) expect(existsSync(`public/${f.file}`)).toBe(true);
    expect(KIT_FONT_FILES).toHaveLength(8);
    for (const lic of ['LICENSE-InterDisplay.txt', 'LICENSE-Nunito.txt']) expect(readFileSync(`public/kit/fonts/${lic}`, 'utf8')).toMatch(/SIL OPEN FONT LICENSE/i);
    const doc = readFileSync('docs/fonts.md', 'utf8');
    expect(doc).toContain('Inter Display');
    expect(doc).toContain('Nunito');
  });
  it('font gate rules cover Inter Display and Nunito', async () => {
    const rulesPath = '../../scripts/kit_font_check.mjs';
    const rules = (await import(/* @vite-ignore */ rulesPath)) as {typeSystemProblems: (s: unknown) => string[]};
    const faces = [...[400, 500, 600, 700].map((w) => ({family: 'Inter Display', weight: String(w), status: 'loaded'})), ...[600, 700].map((w) => ({family: 'Nunito', weight: String(w), status: 'loaded'}))];
    expect(rules.typeSystemProblems({faces, used: [{family: 'Inter Display', weight: '600', count: 2, sample: 'x', loaded: true}]})).toEqual([]);
    expect(rules.typeSystemProblems({faces: faces.slice(0, 3), used: []}).join('|')).toContain('Inter Display 700');
    expect(rules.typeSystemProblems({faces: [], used: []}).length).toBeGreaterThanOrEqual(2);
  });
});

describe('number styles and rounded role', () => {
  it('tabular numbers keep tnum; gradient and outline use the pack accent text colour', () => {
    const t = applyTypeSystem(midnight, 'ios');
    const plain = numberStyle(t, 'numberTabular');
    expect(plain.fontVariantNumeric).toBe('tabular-nums');
    const g = numberStyle(t, 'numberGradient');
    expect(g.color).toBe(t.colors.accentText);
    expect(String(g.backgroundImage)).toContain(t.colors.accentText);
    expect(g.WebkitTextFillColor).toBe('transparent');
    const o = numberStyle(t, 'numberOutline');
    expect(String(o.WebkitTextStroke)).toContain(t.colors.accentText);
    expect(o.fontVariantNumeric).toBe('tabular-nums');
    expect(plain.fontFamily).toContain('Inter Display');
  });
  it('rounded role uses Nunito at 600/700; timers format and keep a fixed width', () => {
    expect(roundedStyle(midnight, 'roundedBadge').fontFamily).toMatch(/^"Nunito"/);
    expect(roundedStyle(midnight, 'roundedTimer').fontWeight).toBe(700);
    expect(timerText(165)).toBe('02:45');
    expect(timerText(-5)).toBe('00:00');
    expect(timerText(3599.9)).toBe('59:59');
    const widths = ['00:00', '11:11', '88:88', '02:45'].map((s) => roundedTextWidth(s, 64));
    for (const w of widths) expect(w).toBeCloseTo(widths[0], 6);
  });
});

describe('kinetic variants', () => {
  const base = {maxWidth: 900, maxFontSize: 96, minFontSize: 40, metrics: INTER_DISPLAY_700, trackingEm: -0.02, lineHeight: 1.1, maxLines: 3};
  it('fit holds for long strings at the widest tracking', () => {
    const long = 'Housing costs outpaced wages in nearly every large metro area last year';
    for (const extra of [0, SETTLE_EXTRA_EM]) {
      const r = fitKinetic(long, base, extra);
      expect(r.fits).toBe(true);
      expect(r.lines.length).toBeLessThanOrEqual(3);
      for (const line of r.lines) expect(measureText(line, r.fontSize, base.metrics, base.trackingEm + extra)).toBeLessThanOrEqual(base.maxWidth + 1e-6);
    }
    const huge = fitKinetic('x '.repeat(200), base, SETTLE_EXTRA_EM);
    expect(huge.fontSize).toBe(base.minFontSize);
    expect(huge.fits).toBe(false);
  });
  it('trackingSettle has exact endpoints and monotonic opacity', () => {
    const o = {duration: 0.8, finalEm: -0.02};
    expect(trackingSettleState(0, 0.5, o)).toMatchObject({opacity: 0, progress: 0, trackingEm: -0.02 + SETTLE_EXTRA_EM});
    expect(trackingSettleState(1.3, 0.5, o)).toMatchObject({opacity: 1, progress: 1, trackingEm: -0.02});
    let prev = 0;
    for (let i = 0; i <= 40; i++) { const s = trackingSettleState(0.5 + i * 0.02, 0.5, o); expect(s.opacity).toBeGreaterThanOrEqual(prev - 1e-9); prev = s.opacity; }
  });
  it('baselineCascade orders words with one gap and settles', () => {
    const w = cascadeWords(['Rent took a', 'bigger bite'], 1, 0.1);
    expect(w.map((x) => x.text)).toEqual(['Rent', 'took', 'a', 'bigger', 'bite']);
    expect(w.map((x) => x.line)).toEqual([0, 0, 0, 1, 1]);
    expect(w[4].start).toBeCloseTo(1.4);
    expect(cascadeWordState(0.9, w[0].start, {response: 0.5, rise: 80})).toEqual({opacity: 0, y: 80});
    const end = cascadeEnd(5, 1, 0.1, 0.5);
    expect(cascadeWordState(end, w[4].start, {response: 0.5, rise: 80}).y).toBeLessThan(1);
    expect(cascadeWordState(end, w[4].start, {response: 0.5, rise: 80}).opacity).toBe(1);
  });
  it('names are registered', () => {
    expect(KINETIC_VARIANT_NAMES).toEqual(['trackingSettle', 'baselineCascade']);
    expect(TYPE_REGISTRY.textStyle).toEqual(TEXT_STYLE_NAMES);
  });
});

describe('validators and registry', () => {
  it('unknown names list the valid values in `file: path: message` form', () => {
    expect(validateTypeSystem(undefined, 'p.json')).toEqual([]);
    expect(validateTypeSystem('ios', 'p.json')).toEqual([]);
    const bad = validateTypeSystem('serif', 'video.project.json');
    expect(formatTypeIssue(bad[0])).toBe('video.project.json: typeSystem: unknown type system "serif" (valid: ios)');
    const t = validateTextStyleName('hugeTitle', 'video.project.json', 'scenes[0].props.textStyle');
    expect(formatTypeIssue(t[0])).toMatch(/^video\.project\.json: scenes\[0\]\.props\.textStyle: unknown text style "hugeTitle" \(valid: .*largeTitle.*trackingSettle/);
    expect(validateTextStyleName('title2', 'f')).toEqual([]);
    expect(unknownNameMessage('textStyle', 'numberOutline')).toBeUndefined();
    expect(validateKineticSpec({variant: 'spin', text: ''}, 'f').map((i) => i.path)).toEqual(['kinetic.variant', 'kinetic.text']);
    expect(validateKineticSpec({variant: 'trackingSettle', text: 'ok', maxLines: 2}, 'f')).toEqual([]);
  });
  it('textStyleByName resolves styles, skips kinetic names and throws on unknown ones', () => {
    expect(textStyleByName(theme, 'title2')).toMatchObject({fontWeight: 600});
    expect(textStyleByName(theme, 'numberOutline')).toBeDefined();
    expect(textStyleByName(theme, 'roundedBadge')).toBeDefined();
    expect(textStyleByName(theme, 'baselineCascade')).toBeUndefined();
    expect(() => textStyleByName(theme, 'comicSans')).toThrow(/unknown text style "comicSans" \(valid: /);
  });
});

describe('font gate roles', () => {
  it('a data-kit-role element in an allowed type-system family is not a fallback', async () => {
    const rulesPath = '../../scripts/kit_font_check.mjs';
    const {fontProblems} = (await import(/* @vite-ignore */ rulesPath)) as {fontProblems: (s: unknown, o?: unknown) => string[]};
    const faces = [400, 500, 600, 700].map((w) => ({family: 'Inter', weight: String(w), status: 'loaded'}));
    const state = {faces, used: [], roles: [{role: 'hero', expect: null, family: 'Inter Display', weight: '700', loaded: true}]};
    expect(fontProblems(state).join('|')).toContain('renders in "Inter Display"');
    expect(fontProblems(state, {allowFamilies: ['Inter Display']})).toEqual([]);
  });
});
