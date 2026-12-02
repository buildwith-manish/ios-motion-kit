import {describe, expect, it} from 'vitest';
import {DATA_STORY_DEMO_SCENES} from '../../src/kit/scenes/DataStoryDemo';
import {MAX_MONEY_PARTS, moneyFromBreakdown, moneyFromWaterfall, moneyModel, moneySceneOf, REST_ID, validateMoney} from '../../src/kit/scenes/money';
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
