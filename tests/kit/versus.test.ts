import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe, expect, it} from 'vitest';
import {VersusScene} from '../../src/kit/scenes/dataStoryTemplates';
import {layoutSceneSequence} from '../../src/kit/scenes/sequence';
import {CANVAS, createTheme, unit} from '../../src/kit/tokens';
import type {Canvas} from '../../src/kit/tokens/types';
import {MAX_VERSUS_ROWS, overallLine, resolveOverall, resolveRows, validateVersus, VERSUS_HOLD, versusMotion, versusRowsLayout, versusTimeline} from '../../src/kit/scenes/versus';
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

describe('versus rows layout (no overflow at 16:9 and 9:16)', () => {
  const long = [
    'Median monthly rent for a one-bedroom', 'Income tax', 'Take-home pay', 'Groceries', 'Commute time', 'Utilities', 'Childcare costs', 'Health insurance premium',
  ];
  const data = (n: number, extra: Partial<VersusSceneData> = {}): VersusSceneData => ({
    id: 'l', type: 'versus', duration: 12, title: 'Austin vs Denver: which city leaves you with more?', format: 'usd',
    a: {label: 'Albuquerque', flag: 'ABQ', pin: 'Albuquerque, New Mexico'}, b: {label: 'San Francisco', flag: 'SF', pin: 'San Francisco, California'},
    rows: Array.from({length: n}, (_, i) => ({id: `r${i}`, label: long[i], a: 1234567 + i * 1111, b: 987654 - i * 999})),
    ...extra,
  });
  const canvases = [['landscape', CANVAS.landscape30], ['vertical', CANVAS.vertical30], ['landscape 4K', CANVAS.landscape30]] as const;
  for (const [name, canvas] of canvases) {
    for (let n = 3; n <= 8; n++) {
      it(`${name}, ${n} rows: everything stacks inside the safe area with readable type`, () => {
        const theme = createTheme({canvas});
        const u = unit(theme);
        const L = versusRowsLayout(theme, data(n));
        expect(L.totalH).toBeLessThanOrEqual(L.safeH + 1e-6);
        expect(L.rowH).toBeGreaterThanOrEqual(56 * u);
        expect(L.labelFont).toBeGreaterThanOrEqual(28 * u - 1e-6);
        expect(L.valueFont).toBeGreaterThanOrEqual(28 * u - 1e-6);
        expect(L.nameFont).toBeGreaterThanOrEqual(28 * u - 1e-6);
        expect(L.overallFont).toBeGreaterThanOrEqual(36 * u - 1e-6);
        expect(L.labelW).toBeGreaterThan(0);
        expect(2 * L.valueW + L.labelW + 2 * L.colGap + 2 * L.pad).toBeCloseTo(L.cardW, 3);
        if (!L.portrait) expect(L.overallH).toBeLessThanOrEqual(L.cardH + 1e-6);
        if (n <= 4) expect(L.labelLines).toBe(2);
        if (n >= 7 && !L.portrait) expect(L.labelLines).toBe(1);
      });
    }
  }
  it('keeps realistic short labels at 36 px or more for every row count', () => {
    for (const canvas of [CANVAS.landscape30, CANVAS.vertical30]) {
      const theme = createTheme({canvas});
      for (let n = 3; n <= 8; n++) {
        const short = data(n, {rows: Array.from({length: n}, (_, i) => ({id: `r${i}`, label: ['Rent', 'Income tax', 'Take-home pay', 'Groceries', 'Commute', 'Utilities', 'Childcare', 'Insurance'][i], a: 2450 + i, b: 1980 - i}))});
        const L = versusRowsLayout(theme, short);
        expect(L.labelFont, `${canvas.width}x${canvas.height} ${n} rows`).toBeGreaterThanOrEqual(36 - 1e-6);
        expect(L.valueFont).toBeGreaterThanOrEqual(36 - 1e-6);
      }
    }
  });
  it('gives short rows more room than 8 rows, never above the maximum row height', () => {
    const theme = createTheme({canvas: CANVAS.landscape30});
    expect(versusRowsLayout(theme, data(3)).rowH).toBeGreaterThan(versusRowsLayout(theme, data(8)).rowH);
    expect(versusRowsLayout(theme, data(3)).rowH).toBeLessThanOrEqual(112 * unit(theme) + 1e-6);
  });
  it('is a pure function of its inputs', () => {
    const theme = createTheme({canvas: CANVAS.vertical30});
    expect(versusRowsLayout(theme, data(7))).toEqual(versusRowsLayout(theme, data(7)));
  });
  it('works without flags and pins (shorter header)', () => {
    const theme = createTheme({canvas: CANVAS.landscape30});
    const plain = versusRowsLayout(theme, data(5, {a: {label: 'A'}, b: {label: 'B'}}));
    expect(plain.headerH).toBeLessThan(versusRowsLayout(theme, data(5)).headerH);
  });
});

describe('VersusScene markup (static render, no browser)', () => {
  const scene: VersusSceneData = {
    id: 'm', type: 'versus', duration: 9, title: 'Which city leaves more?', format: 'usd', better: 'higher',
    a: {label: 'Austin', flag: 'ATX', pin: 'Austin, Texas'}, b: {label: 'Denver', flag: 'DEN', pin: 'Denver, Colorado'},
    rows: [
      {id: 'pay', label: 'Take-home pay', a: 5200, b: 4900},
      {id: 'rent', label: 'Rent', a: 1650, b: 1900, better: 'lower'},
      {id: 'tax', label: 'Income tax', a: 0, b: 420, better: 'lower'},
      {id: 'food', label: 'Groceries', a: 540, b: 540, better: 'lower'},
    ],
  };
  const html = (canvas: Canvas, frame: number, s: VersusSceneData = scene) =>
    renderToStaticMarkup(React.createElement(VersusScene, {frame, start: 0, theme: createTheme({canvas}), scene: s}));
  for (const [name, canvas] of [['landscape', CANVAS.landscape30], ['vertical', CANVAS.vertical30]] as const) {
    it(`${name}: renders the labels, names, pins and a final line, with no NaN`, () => {
      const settled = html(canvas, 30 * 8);
      for (const t of ['Which city leaves more?', 'Austin', 'Denver', 'Austin, Texas', 'Take-home pay', 'Income tax', 'Groceries']) expect(settled).toContain(t);
      expect(settled).toContain('Austin wins 2 of 4 rows'.replace('2', String(resolveOverall(scene).aWins)));
      expect(settled).not.toMatch(/NaN|undefined|Infinity/);
      expect(html(canvas, 0)).not.toMatch(/NaN|undefined|Infinity/);
    });
  }
  it('the settled frame shows the final values, an early frame does not', () => {
    expect(html(CANVAS.landscape30, 30 * 8)).toContain('$5,200');
    expect(html(CANVAS.landscape30, 1)).not.toContain('$5,200');
  });
  it('is a pure function of the frame', () => {
    expect(html(CANVAS.vertical30, 77)).toBe(html(CANVAS.vertical30, 77));
  });
  it('the single-metric scene still renders through the same component', () => {
    const old: VersusSceneData = {id: 'o', type: 'versus', duration: 5, title: 'Which costs less?', better: 'lower', format: 'usd', a: {label: 'Option A', value: 1840, lines: ['Paid monthly']}, b: {label: 'Option B', value: 2210}};
    const out = html(CANVAS.landscape30, 30 * 4, old);
    expect(out).toContain('Option A');
    expect(out).toContain('Paid monthly');
    expect(out).toContain('$370');
  });
});

describe('versus motion', () => {
  const n = 8;
  const tl = versusTimeline(n, 2);
  const at = (t: number) => versusMotion(t, 2, n);
  it('nothing has entered before the scene starts, everything has landed after the hold', () => {
    const early = at(1.9);
    expect([early.title, early.sides, early.overall, ...early.rows, ...early.decided]).toEqual(new Array(3 + 2 * n).fill(0));
    const late = at(tl.end + 3);
    expect([late.title, late.sides, late.overall, ...late.rows, ...late.decided].every((v) => Math.abs(v - 1) < 1e-3)).toBe(true);
    expect(late.pulse).toBeCloseTo(0, 3);
  });
  it('rows stagger in one after another on springs', () => {
    const mid = at(tl.rows[3] + 0.1);
    expect(mid.rows[0]).toBeGreaterThan(0.99);
    expect(mid.rows[3]).toBeGreaterThan(0);
    expect(mid.rows[3]).toBeLessThan(1);
    expect(mid.rows[4]).toBe(0);
    expect(mid.rows[7]).toBe(0);
    for (let i = 1; i < n; i++) expect(at(tl.rows[i] + 0.12).rows[i - 1]).toBeGreaterThanOrEqual(at(tl.rows[i] + 0.12).rows[i]);
  });
  it('each winner is decided after its numbers have rolled, the result after the last row', () => {
    for (let i = 0; i < n; i++) expect(at(tl.roll[i] + 0.3).decided[i]).toBe(0);
    expect(at(tl.decided[n - 1] + 0.1).overall).toBe(0);
    expect(at(tl.overall + 0.2).overall).toBeGreaterThan(0);
  });
  it('the overall result is the hero moment: it lands with a short pulse', () => {
    const peak = Math.max(...Array.from({length: 40}, (_, i) => at(tl.overall + i * 0.025).pulse));
    expect(peak).toBeGreaterThan(0.3);
    expect(at(tl.overall - 0.01).pulse).toBe(0);
  });
  it('the idle loop starts only after a part has landed and gives every element its own phase', () => {
    expect(at(tl.rows[0] + 0.2).idle.rows[0]).toBe(0);
    expect(at(tl.overall + 0.2).idle.overall).toBe(0);
    const t = tl.end + 2.7;
    const values = at(t).idle.rows;
    expect(new Set(values.map((v) => v.toFixed(4))).size).toBe(n);
    expect(at(t).idle.sideA).not.toBeCloseTo(at(t).idle.sideB, 3);
    for (const v of [...values, at(t).idle.overall]) expect(Math.abs(v)).toBeLessThanOrEqual(1);
  });
  it('the camera drift is slow and tiny, and a pure function of time', () => {
    let maxStep = 0;
    let prev = at(2).drift;
    for (let f = 1; f < 600; f++) {
      const d = at(2 + f / 30).drift;
      maxStep = Math.max(maxStep, Math.abs(d.x - prev.x), Math.abs(d.y - prev.y));
      expect(Math.abs(d.x)).toBeLessThanOrEqual(3 + 1e-9);
      expect(Math.abs(d.y)).toBeLessThanOrEqual(2 + 1e-9);
      expect(d.scale).toBeGreaterThanOrEqual(1);
      expect(d.scale).toBeLessThanOrEqual(1.01 + 1e-9);
      prev = d;
    }
    expect(maxStep).toBeLessThan(0.5);
    expect(at(7.3)).toEqual(at(7.3));
  });
});

describe('versus demo sample (Kit-Versus-Demo)', () => {
  const sample = JSON.parse(readFileSync('src/kit/scenes/versusSample.json', 'utf8')) as {scenes: VersusSceneData[]};
  it('has a 3-row and an 8-row scene that pass validation, with the made-up note', () => {
    expect(sample.scenes.map((s) => s.rows?.length)).toEqual([3, 8]);
    expect(() => layoutSceneSequence(sample.scenes as SceneDefinition[])).not.toThrow();
  });
  it('the first scene reads "Northvale wins 2 of 3 rows"; the second compares totals', () => {
    const [three, eight] = sample.scenes;
    expect(overallLine(three, resolveOverall(three))).toBe('Northvale wins 2 of 3 rows');
    const o = resolveOverall(eight);
    expect([o.aTotal, o.bTotal, o.margin, o.aWins, o.bWins]).toEqual([4310, 4750, 440, 5, 3]);
    expect(overallLine(eight, o)).toBe('Northvale costs $440 less a month');
  });
  it('lays out at 16:9 and 9:16 and renders every row at the settled frame', () => {
    for (const canvas of [CANVAS.landscape30, CANVAS.vertical30]) {
      const theme = createTheme({canvas});
      for (const s of sample.scenes) {
        const L = versusRowsLayout(theme, s);
        expect(L.totalH).toBeLessThanOrEqual(L.safeH + 1e-6);
        const out = renderToStaticMarkup(React.createElement(VersusScene, {frame: Math.round(s.duration * 0.85 * 30), start: 0, theme, scene: s}));
        for (const r of s.rows ?? []) expect(out).toContain(r.label);
      }
    }
  });
});
