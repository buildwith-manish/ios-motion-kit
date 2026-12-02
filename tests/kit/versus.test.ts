import {describe, expect, it} from 'vitest';
import {layoutSceneSequence} from '../../src/kit/scenes/sequence';
import {MAX_VERSUS_ROWS, overallLine, resolveOverall, resolveRows, validateVersus, VERSUS_HOLD, versusTimeline} from '../../src/kit/scenes/versus';
import type {SceneDefinition, VersusSceneData} from '../../src/kit/scenes/types';

const rows = (n: number) => Array.from({length: n}, (_, i) => ({id: `r${i}`, label: `Row ${i}`, a: 100 + i, b: 110 - i}));
const base: VersusSceneData = {id: 'v', type: 'versus', duration: 8, title: 'T', a: {label: 'Austin'}, b: {label: 'Denver'}, rows: rows(5)};
const check = (extra: Record<string, unknown>) => validateVersus({...base, ...extra} as SceneDefinition);

describe('versus validation', () => {
  it('keeps the single-metric scene working', () => {
    const old = {id: 'o', type: 'versus', duration: 5, title: 'T', better: 'lower', format: 'usd', a: {label: 'A', value: 1840, lines: ['x']}, b: {label: 'B', value: 2210}} as SceneDefinition;
    expect(() => validateVersus(old)).not.toThrow();
    expect(() => layoutSceneSequence([old])).not.toThrow();
  });
  it('rejects a single-metric scene without finite values', () => {
    const one = (a: unknown, b: unknown) => validateVersus({id: 'o', type: 'versus', duration: 5, title: 'T', a: {label: 'A', value: a}, b: {label: 'B', value: b}} as unknown as SceneDefinition);
    expect(() => one(NaN, 1)).toThrow(/Scene "o" \(versus\): a\.value must be a finite number/);
    expect(() => one(1, undefined)).toThrow(/b\.value/);
  });
  it('ignores other scene types', () => {
    expect(() => validateVersus({id: 'x', type: 'hook', duration: 3, title: 'a'})).not.toThrow();
  });
  it('accepts 3 to 8 rows and rejects other counts', () => {
    for (const n of [3, 5, 8]) expect(() => check({rows: rows(n), duration: 12})).not.toThrow();
    expect(() => check({rows: rows(2)})).toThrow(/rows needs 3 to 8 entries \(got 2\)/);
    expect(() => check({rows: rows(MAX_VERSUS_ROWS + 1)})).toThrow(/rows needs 3 to 8 entries \(got 9\)/);
    expect(() => check({rows: []})).toThrow(/got 0/);
  });
  it('rejects non-finite row numbers, blank ids and duplicate ids, naming the row', () => {
    const r = rows(4);
    expect(() => check({rows: r.map((x, i) => (i === 2 ? {...x, a: NaN} : x))})).toThrow(/rows\[2\] \("r2"\)\.a must be a finite number/);
    expect(() => check({rows: r.map((x, i) => (i === 1 ? {...x, b: Infinity} : x))})).toThrow(/rows\[1\].*\.b/);
    expect(() => check({rows: r.map((x, i) => (i === 0 ? {...x, id: ' '} : x))})).toThrow(/rows\[0\]\.id is required/);
    expect(() => check({rows: r.map((x) => ({...x, id: 'same'}))})).toThrow(/used twice/);
    expect(() => check({rows: r.map((x, i) => (i === 3 ? {...x, label: ''} : x))})).toThrow(/rows\[3\].*label/);
  });
  it('rejects bad direction, format, overall and side fields', () => {
    expect(() => check({better: 'bigger'})).toThrow(/better must be/);
    expect(() => check({rows: rows(3).map((x) => ({...x, better: 'up'}))})).toThrow(/rows\[0\].*better/);
    expect(() => check({format: 'euro'})).toThrow(/format must be a preset name/);
    expect(() => check({overall: 'avg'})).toThrow(/overall must be/);
    expect(() => check({a: {label: 'A', flag: 'TOOLONG'}})).toThrow(/a\.flag/);
    expect(() => check({b: {label: 'B', pin: ' '}})).toThrow(/b\.pin/);
    expect(() => check({a: {label: ''}})).toThrow(/a\.label is required/);
  });
  it('overall total needs one format and one direction', () => {
    expect(() => check({overall: 'total', rows: rows(3).map((x, i) => ({...x, format: i ? 'pct' : 'usd'}))})).toThrow(/shared format/);
    expect(() => check({overall: 'total', rows: rows(3).map((x, i) => ({...x, better: i ? 'lower' : 'higher'}))})).toThrow(/shared direction/);
    expect(() => check({overall: 'total', format: 'usd'})).not.toThrow();
  });
  it('overall without rows is an error', () => {
    expect(() => validateVersus({id: 'o', type: 'versus', duration: 5, title: 'T', overall: 'rows', a: {label: 'A', value: 1}, b: {label: 'B', value: 2}} as SceneDefinition)).toThrow(/need rows/);
  });
  it('rejects a duration too short for the rows, and says how long it needs', () => {
    const need = versusTimeline(8).end + VERSUS_HOLD;
    expect(() => check({rows: rows(8), duration: 4})).toThrow(new RegExp(`needs at least ${need.toFixed(2)} s`));
    expect(() => check({rows: rows(8), duration: need})).not.toThrow();
  });
  it('runs from layoutSceneSequence', () => {
    expect(() => layoutSceneSequence([{...base, rows: rows(2)} as SceneDefinition])).toThrow(/Scene "v" \(versus\)/);
  });
});

describe('versus rows', () => {
  it('picks a winner per row with higher / lower and per-row overrides', () => {
    const r = resolveRows({better: 'lower', rows: [{id: 'rent', label: 'Rent', a: 1500, b: 1800}, {id: 'pay', label: 'Pay', a: 5000, b: 4500, better: 'higher'}, {id: 'tax', label: 'Tax', a: 300, b: 300}]});
    expect(r.map((x) => x.verdict.winner)).toEqual(['a', 'a', 'tie']);
    expect(r[0].verdict.margin).toBe(300);
  });
  it('counts rows won and writes the overall line', () => {
    const s = {...base, rows: [1, 2, 3, 4, 5, 6, 7].map((n) => ({id: `r${n}`, label: `R${n}`, a: n <= 5 ? 10 : 1, b: 5}))} as VersusSceneData;
    const o = resolveOverall(s);
    expect([o.winner, o.aWins, o.bWins, o.rows]).toEqual(['a', 5, 2, 7]);
    expect(overallLine(s, o)).toBe('Austin wins 5 of 7 rows');
    expect(overallLine({...s, overallText: '{winner} takes {wins}/{rows}'}, o)).toBe('Austin takes 5/7');
  });
  it('level rows are a tie and use tieText', () => {
    const s = {...base, rows: [{id: 'a', label: 'A', a: 2, b: 1}, {id: 'b', label: 'B', a: 1, b: 2}, {id: 'c', label: 'C', a: 3, b: 3}]} as VersusSceneData;
    const o = resolveOverall(s);
    expect(o.winner).toBe('tie');
    expect(overallLine(s, o)).toBe('Level: 1 rows each');
    expect(overallLine({...s, tieText: 'Dead heat'}, o)).toBe('Dead heat');
  });
  it('total mode compares sums with a shared format', () => {
    const s = {...base, format: 'usd', overall: 'total', better: 'lower', rows: [{id: 'a', label: 'A', a: 1000, b: 1200}, {id: 'b', label: 'B', a: 500, b: 450}, {id: 'c', label: 'C', a: 200, b: 300}]} as VersusSceneData;
    const o = resolveOverall(s);
    expect([o.winner, o.aTotal, o.bTotal, o.margin]).toEqual(['a', 1700, 1950, 250]);
    expect(overallLine(s, o)).toBe('Austin wins by $250');
  });
});

describe('versus timeline', () => {
  it('staggers rows in order and lands the result last', () => {
    const t = versusTimeline(8, 10);
    expect(t.rows).toHaveLength(8);
    expect(t.rows.every((x, i) => i === 0 || x > t.rows[i - 1])).toBe(true);
    expect(t.rows[0]).toBeGreaterThan(t.sides);
    expect(t.overall).toBeGreaterThan(t.decided[7]);
    expect(t.end).toBeGreaterThan(t.overall);
    expect(versusTimeline(3).end).toBeLessThan(versusTimeline(8).end);
  });
});
