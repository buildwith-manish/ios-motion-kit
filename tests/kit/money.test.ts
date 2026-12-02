import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe, expect, it} from 'vitest';
import {BreakdownScene} from '../../src/kit/scenes/dataStoryTemplates';
import {moneyDemoScenes} from '../../src/kit/scenes/MoneyDemo';
import {CANVAS, createTheme, safeRect, unit} from '../../src/kit/tokens';
import {DATA_STORY_DEMO_SCENES} from '../../src/kit/scenes/DataStoryDemo';
import {MAX_MONEY_PARTS, MONEY_CAMERA_TO, MONEY_STYLES, moneyColors, moneyFromBreakdown, moneyFromWaterfall, moneyLayout, moneyListEntries, moneyModel, moneyMotion, moneySceneOf, moneyTimeline, REST_ID, validateMoney} from '../../src/kit/scenes/money';
import {layoutSceneSequence} from '../../src/kit/scenes/sequence';
import type {BreakdownSceneData, MoneyBreakdownSceneData, SceneDefinition, WaterfallSceneData} from '../../src/kit/scenes/types';

const base: MoneyBreakdownSceneData = {
  id: 'm', type: 'breakdown', duration: 8, title: 'T', gross: 4000, style: 'waterfall', format: 'usd',
  parts: [{id: 'tax', label: 'Tax', amount: 800}, {id: 'save', label: 'Savings', amount: 300, kind: 'keep'}, {id: 'rent', label: 'Rent', amount: 1500}],
};
const check = (extra: Record<string, unknown>) => validateMoney({...base, ...extra} as SceneDefinition);
const old = <T extends string>(type: T) => DATA_STORY_DEMO_SCENES.find((s) => s.type === type) as SceneDefinition;

describe('money model', () => {
  it('computes what is left, ordering deductions, kept parts, then the rest', () => {
    const m = moneyModel(base);
    expect(m.left).toBe(1700);
    expect(m.totalLabel).toBe('Gross pay');
    expect(m.segments.map((s) => [s.id, s.kind, s.from, s.to])).toEqual([['tax', 'deduction', 4000, 3200], ['rent', 'deduction', 3200, 1700], ['save', 'keep', 1700, 1400], [REST_ID, 'rest', 1400, 0]]);
    expect(m.segments.reduce((a, s) => a + s.share, 0)).toBeCloseTo(1);
  });
  it('has no rest segment and an exact 0 when everything is spent, despite float error', () => {
    const m = moneyModel({...base, gross: undefined, total: 0.3, parts: [{id: 'a', label: 'A', amount: 0.1}, {id: 'b', label: 'B', amount: 0.2}]});
    expect(m.left).toBe(0);
    expect(m.totalLabel).toBe('Total');
    expect(m.segments.map((s) => s.id)).toEqual(['a', 'b']);
  });
});

describe('money validation', () => {
  it('rejects deductions over the total, naming both numbers', () => {
    expect(() => check({gross: 2000})).toThrow(/Scene "m" \(breakdown\): deductions \(2300\) exceed the gross \(2000\) by 300/);
    expect(() => check({gross: 2400})).toThrow(/kept parts \(300\) are more than what is left after deductions \(100\)/);
  });
  it('rejects non-finite numbers', () => {
    expect(() => check({gross: NaN})).toThrow(/gross must be a finite number/);
    expect(() => check({gross: undefined, total: Infinity})).toThrow(/total must be a finite number/);
    for (const amount of [NaN, Infinity, '5']) expect(() => check({parts: [base.parts[0], {id: 'x', label: 'X', amount}]})).toThrow(/parts\[1\] \("x"\)\.amount must be a finite number/);
  });
  it('rejects bad counts, ids, amounts, style, highlight and a double total', () => {
    const many = (n: number) => Array.from({length: n}, (_, i) => ({id: `p${i}`, label: `P${i}`, amount: 1}));
    expect(() => check({parts: many(1)})).toThrow(/2 to 8 entries \(got 1\)/);
    expect(() => check({parts: many(MAX_MONEY_PARTS + 1)})).toThrow(/got 9/);
    expect(() => check({parts: [base.parts[0], base.parts[0]]})).toThrow(/used twice/);
    expect(() => check({parts: [base.parts[0], {id: 'n', label: 'N', amount: -1}]})).toThrow(/0 or more/);
    expect(() => check({style: 'pie'})).toThrow(/style must be one of waterfall, donut, stacked/);
    expect(() => check({style: undefined})).toThrow(/style/);
    expect(() => check({highlight: 'nope'})).toThrow(/highlight "nope" is not a part id/);
    expect(() => check({total: 4000})).toThrow(/exactly one of total or gross/);
    expect(() => check({gross: 0, parts: many(2)})).toThrow(/greater than 0/);
  });
  it('runs from layoutSceneSequence', () => {
    expect(() => layoutSceneSequence([{...base, gross: 100}])).toThrow(/exceed/);
  });
});

describe('old data keeps working', () => {
  it('leaves old breakdown and waterfall data without style alone', () => {
    expect(moneySceneOf(old('breakdown'))).toBeUndefined();
    expect(moneySceneOf(old('waterfall'))).toBeUndefined();
    expect(() => layoutSceneSequence(DATA_STORY_DEMO_SCENES)).not.toThrow();
  });
  it('maps the demo breakdown data: total is the sum, nothing left', () => {
    const m = moneyModel(moneyFromBreakdown(old('breakdown') as BreakdownSceneData, 'donut'));
    expect([m.total, m.left, m.segments.length, m.highlight]).toEqual([1000, 0, 4, 'a']);
  });
  it('maps the demo waterfall data: gains join the total and what is left is unchanged', () => {
    const m = moneyModel(moneyFromWaterfall(old('waterfall') as WaterfallSceneData, 'stacked'));
    expect([m.total, m.left, m.totalLabel, m.leftLabel]).toEqual([1040, 510, 'Start plus additions', 'Left']);
    expect(m.segments.map((s) => s.id)).toEqual(['a', 'c', REST_ID]);
  });
  it('routes old data with a style through the mapping, and validates it', () => {
    expect(moneySceneOf({...old('waterfall'), style: 'donut'} as SceneDefinition)?.style).toBe('donut');
    const broke = {...old('waterfall'), style: 'donut', steps: [{id: 'a', label: 'A', delta: -800}, {id: 'b', label: 'B', delta: -200}]} as SceneDefinition;
    expect(() => validateMoney(broke)).toThrow(/exceed/);
  });
});

const parts = (n: number, label = 'Part') => Array.from({length: n}, (_, i) => ({id: `p${i}`, label: `${label} ${i + 1}`, amount: 100 + i}));
const themes = [CANVAS.landscape30, CANVAS.vertical30].map((canvas) => createTheme({canvas}));
const render = (theme: ReturnType<typeof createTheme>, scene: MoneyBreakdownSceneData, time = 6): string =>
  renderToStaticMarkup(React.createElement(BreakdownScene, {frame: Math.round(time * theme.canvas.fps), start: 0, theme, scene}));

describe('money layout', () => {
  it('fits 2 to 8 parts in every style and orientation, one row per label', () => {
    for (const theme of themes) for (const style of MONEY_STYLES) for (let n = 2; n <= 8; n++) {
      const m = moneyModel({...base, style, parts: parts(n, 'A rather long label for a part'), gross: 9000});
      const L = moneyLayout(theme, m);
      const u = unit(theme);
      const safe = safeRect(theme, 'title');
      const listH = L.list.rows * L.list.rowH + (L.list.rows - 1) * L.list.rowGap;
      const used = style === 'waterfall' ? listH : style === 'stacked' ? L.bar.height + L.bar.gap + listH : L.donut.stacked ? L.donut.size + L.gap + listH : Math.max(L.donut.size, listH);
      expect(used).toBeLessThanOrEqual(L.innerH + 1e-6);
      expect(L.list.rowH).toBeGreaterThanOrEqual(L.list.labelFont * 1.1);
      expect(L.list.labelFont).toBeGreaterThanOrEqual(28 * u);
      expect(L.list.valueFont).toBeGreaterThanOrEqual(28 * u);
      expect(L.list.labelW).toBeGreaterThan(150 * u);
      expect(L.width * MONEY_CAMERA_TO).toBeLessThanOrEqual(safe.width + 1e-6);
      expect(L.height * MONEY_CAMERA_TO).toBeLessThanOrEqual(safe.height + 1e-6);
      if (style === 'donut') expect(L.donut.size).toBeGreaterThanOrEqual(299 * u);
    }
  });
  it('gives deductions and kept money different colours', () => {
    const colors = moneyColors(themes[0], moneyModel({...base, gross: 9000, parts: parts(8)}).segments);
    expect(new Set(colors).size).toBe(colors.length);
  });
});

describe('money scene', () => {
  it('draws every label and ends on what is left, in all three styles', () => {
    for (const theme of themes) for (const style of MONEY_STYLES) {
      const html = render(theme, {...base, style, highlight: 'rent'});
      for (const label of ['Tax', 'Rent', 'Savings', 'What is left', 'of $4,000']) expect(html).toContain(label);
      expect(html).toContain('data-kit-role="hero"');
      expect(html).not.toContain('NaN');
    }
  });
  it('renders old data with a style through the same scene', () => {
    const scene = {...old('breakdown'), style: 'donut'} as unknown as MoneyBreakdownSceneData;
    expect(render(themes[0], scene)).toContain('of 1,000');
  });
});

describe('money motion', () => {
  const m = moneyModel({...base, highlight: 'rent'});
  const at = (t: number) => moneyMotion(t, 0, 8, m);
  const tl = moneyTimeline(moneyListEntries(m).length);

  it('staggers the entries, then lands the hero and the highlight', () => {
    expect(tl.items.every((v, i) => i === 0 || Math.abs(v - tl.items[i - 1] - 0.28) < 1e-9)).toBe(true);
    expect(at(0).items.every((v) => v === 0)).toBe(true);
    const mid = at(tl.items[2]);
    expect(mid.items[0]).toBeGreaterThan(mid.items[1]);
    expect(mid.items[2]).toBe(0);
    expect([mid.hero, mid.highlight]).toEqual([0, 0]);
    const done = at(7.5);
    expect(done.hero).toBeCloseTo(1, 3);
    expect(done.highlight).toBeCloseTo(1, 3);
  });
  it('pushes the camera slowly within its limit and idles each element on its own offset', () => {
    expect(at(0).camera).toBe(1);
    expect(at(4).camera).toBeGreaterThan(1);
    expect(at(99).camera).toBeCloseTo(MONEY_CAMERA_TO);
    const idle = at(7);
    expect(new Set([...idle.idle.items, idle.idle.hero].map((v) => v.toFixed(4))).size).toBe(idle.idle.items.length + 1);
    expect([...idle.idle.items, idle.idle.hero].every((v) => Math.abs(v) <= 1)).toBe(true);
  });
  it('is a pure function of time', () => {
    expect(at(3.21)).toMatchObject({items: at(3.21).items, camera: at(3.21).camera});
  });
  it('requires enough duration to hold the result', () => {
    expect(() => check({duration: 3})).toThrow(/duration 3 s is too short; needs at least/);
    expect(() => check({duration: 6, parts: parts(8), gross: 9000})).not.toThrow();
  });
});

describe('money demo', () => {
  it('renders the same data in all three styles, and every dataset is valid', () => {
    for (const dataset of ['sample', 'two', 'eight'] as const) {
      const scenes = moneyDemoScenes(dataset) as MoneyBreakdownSceneData[];
      expect(scenes.map((s) => s.style)).toEqual(['waterfall', 'donut', 'stacked']);
      expect(new Set(scenes.map((s) => JSON.stringify([s.title, s.gross, s.total, s.parts]))).size).toBe(1);
      expect(() => layoutSceneSequence(scenes)).not.toThrow();
    }
    expect(moneyModel(moneyDemoScenes()[0] as MoneyBreakdownSceneData).left).toBe(970);
  });
});

describe('money figures at rest', () => {
  const printed = (html: string): string[] => [...html.matchAll(/>(−?\$[\d,]+)</g)].map((m) => m[1]);
  it('prints exactly what is left and signed deductions, never a part-carried figure', () => {
    const scene = moneyDemoScenes()[0] as MoneyBreakdownSceneData;
    for (const theme of themes) for (const style of MONEY_STYLES) {
      const figures = printed(render(theme, {...scene, style}, 7));
      expect(figures).toContain('$970');
      expect(figures).toContain('−$780');
      expect(figures).toContain('−$1,650');
      expect(figures).not.toContain('$1,970');
    }
  });
});
