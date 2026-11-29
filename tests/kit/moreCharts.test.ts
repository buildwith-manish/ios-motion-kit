import {describe, expect, it} from 'vitest';
import {
  bulletLayout, bumpLayout, bumpRanks, calendarLayout, dumbbellLayout, fitLabel, gaugeGeometry, histogramBins, isoDayMs, placeScatterLabels, scatterPoints,
  splitFlowLayout, treemapLayout, truncateLabel, valueDomain,
} from '../../src/kit/charts/more';
import {MORE_CHART_KINDS, moreItemIds, validateMoreChart, type MoreChart} from '../../src/kit/charts/more';
import {formatNumber} from '../../src/kit/text/format';
import {validateChartScene} from '../../src/kit/scenes/chartSceneValidation';
import type {SceneDefinition} from '../../src/kit/scenes/types';
import {CHART_MORE_DEMO_SCENES} from '../../src/kit/scenes/ChartMoreDemo';

const area = {x: 0, y: 0, w: 1000, h: 500};
const overlap = (a: {x: number; y: number; w: number; h: number}, b: {x: number; y: number; w: number; h: number}): boolean =>
  Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.5 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.5;

describe('labels', () => {
  it('truncates with the one rule', () => {
    expect(truncateLabel('Short', 10)).toBe('Short');
    expect(truncateLabel('A very long label', 8)).toBe('A very\u2026');
    expect(truncateLabel('abc', 1)).toBe('\u2026');
    expect(truncateLabel('abc', 0)).toBe('');
  });
  it('fits to a pixel width', () => {
    const m = (s: string): number => s.length * 10;
    expect(fitLabel('Housing', 100, m)).toBe('Housing');
    const f = fitLabel('Housing and utilities', 100, m);
    expect(m(f)).toBeLessThanOrEqual(100);
    expect(f.endsWith('\u2026')).toBe(true);
  });
});

describe('valueDomain', () => {
  it('handles empty, single, null and negative values', () => {
    expect(valueDomain([])).toEqual([0, 1]);
    expect(valueDomain([null, undefined, NaN])).toEqual([0, 1]);
    const one = valueDomain([5]);
    expect(one[0]).toBeLessThan(5);
    expect(one[1]).toBeGreaterThan(5);
    const neg = valueDomain([-30, 10]);
    expect(neg[0]).toBeLessThanOrEqual(-30);
    expect(valueDomain([4], 0)[0]).toBe(0);
  });
});

describe('dumbbell', () => {
  it('rows keep order, delta sign and missing ends', () => {
    const {rows} = dumbbellLayout([{label: 'a', from: 10, to: 30}, {label: 'b', from: 30, to: 10}, {label: 'c', from: null, to: 5}], area);
    rows.map((r) => r.y).forEach((y, i) => expect(y).toBeCloseTo([500 / 6, 250, 500 - 500 / 6][i], 6));
    expect(rows[0].delta).toBe(20);
    expect(rows[1].delta).toBe(-20);
    expect(rows[2].missing).toBe(true);
    expect(rows[2].x0).toBe(rows[2].x1);
  });
  it('empty and single item', () => {
    expect(dumbbellLayout([], area).rows).toEqual([]);
    expect(dumbbellLayout([{label: 'a', from: 1, to: 1}], area).rows[0].delta).toBe(0);
  });
});

describe('bump', () => {
  it('ranks per period with ties and nulls', () => {
    const r = bumpRanks([{name: 'a', values: [5, null, 1]}, {name: 'b', values: [5, 3, 9]}, {name: 'c', values: [1, 2, 4]}], 3);
    expect(r).toEqual([[1, null, 3], [2, 1, 1], [3, 2, 2]]);
  });
  it('twelve series stay inside the area; single period centres', () => {
    const series = Array.from({length: 12}, (_, i) => ({name: `s${i}`, values: [i, 12 - i, i * 2]}));
    const {points} = bumpLayout(bumpRanks(series, 3), area);
    points.flat().forEach((p) => { expect(p).not.toBeNull(); expect(p!.y).toBeGreaterThanOrEqual(0); expect(p!.y).toBeLessThanOrEqual(500); });
    const one = bumpLayout([[1]], area);
    expect(one.points[0][0]).toEqual({x: 500, y: 250, rank: 1});
    expect(bumpLayout([], area).points).toEqual([]);
  });
});

describe('treemap', () => {
  it('tiles the area exactly, proportional to value', () => {
    const items = [6, 6, 4, 3, 2, 2, 1].map((value, i) => ({label: `i${i}`, value}));
    const cells = treemapLayout(items, area);
    expect(cells).toHaveLength(7);
    expect(cells.reduce((m, c) => m + c.w * c.h, 0)).toBeCloseTo(500000, 3);
    cells.forEach((c) => expect((c.w * c.h) / 500000).toBeCloseTo(c.share, 6));
    for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) expect(overlap(cells[i], cells[j])).toBe(false);
    cells.forEach((c) => { expect(c.x).toBeGreaterThanOrEqual(-1e-6); expect(c.x + c.w).toBeLessThanOrEqual(1000 + 1e-6); expect(c.y + c.h).toBeLessThanOrEqual(500 + 1e-6); });
  });
  it('drops zero, negative and non-finite; empty and single', () => {
    expect(treemapLayout([], area)).toEqual([]);
    expect(treemapLayout([{label: 'a', value: 0}, {label: 'b', value: -3}, {label: 'c', value: NaN}], area)).toEqual([]);
    const one = treemapLayout([{label: 'a', value: 7}], area);
    expect(one).toHaveLength(1);
    expect([one[0].x, one[0].y]).toEqual([0, 0]);
    expect(one[0].w).toBeCloseTo(1000, 6);
    expect(one[0].h).toBeCloseTo(500, 6);
  });
  it('twelve items keep input index', () => {
    const cells = treemapLayout(Array.from({length: 12}, (_, i) => ({label: `n${i}`, value: i + 1})), area);
    expect(cells.map((c) => c.index)).toEqual([...Array(12).keys()]);
  });
});

describe('calendar', () => {
  it('parses real dates only', () => {
    expect(Number.isNaN(isoDayMs('2026-02-30'))).toBe(true);
    expect(Number.isNaN(isoDayMs('2026-2-3'))).toBe(true);
    expect(Number.isFinite(isoDayMs('2024-02-29'))).toBe(true);
  });
  it('Monday-first weeks, levels, nulls and negatives', () => {
    const days = [{date: '2026-03-01', value: 0}, {date: '2026-03-02', value: 10}, {date: '2026-03-09', value: -20}, {date: '2026-03-10', value: null}];
    const {cells, weeks} = calendarLayout(days, area, {levels: 4});
    expect(weeks).toBe(3); // Sun 1 Mar belongs to the week of Mon 23 Feb
    const by = (d: string) => cells.find((c) => c.date === d)!;
    expect(by('2026-03-01')).toMatchObject({week: 0, weekday: 6, level: 0});
    expect(by('2026-03-02')).toMatchObject({week: 1, weekday: 0});
    expect(by('2026-03-02').level).toBe(2);
    expect(by('2026-03-09').level).toBe(4);
    expect(by('2026-03-10').level).toBe(0);
    expect(by('2026-03-10').value).toBeNull();
    cells.forEach((c) => { expect(c.w).toBe(c.h); expect(c.x + c.w).toBeLessThanOrEqual(1000 + 1e-6); expect(c.y + c.h).toBeLessThanOrEqual(500 + 1e-6); });
  });
  it('empty and single day', () => {
    expect(calendarLayout([], area).cells).toEqual([]);
    expect(calendarLayout([{date: '2026-01-01', value: 3}], area).cells).toHaveLength(1);
    expect(calendarLayout([{date: 'nope', value: 3}], area).cells).toEqual([]);
  });
  it('a full year fits 53 weeks', () => {
    const days = Array.from({length: 365}, (_, i) => ({date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), value: i % 7}));
    const r = calendarLayout(days, area, {gap: 2});
    expect(r.weeks).toBeLessThanOrEqual(54);
    expect(r.cells).toHaveLength(365);
  });
});

describe('gauge', () => {
  it('fraction and sweep', () => {
    expect(gaugeGeometry(50, 0, 100)).toMatchObject({fraction: 0.5, startDeg: -135, endDeg: 135, valueDeg: 0, over: false, under: false});
    expect(gaugeGeometry(50, 0, 100, {sweepDeg: 360})).toMatchObject({startDeg: 0, endDeg: 360, valueDeg: 180});
  });
  it('clamps and reports over / under', () => {
    expect(gaugeGeometry(150, 0, 100)).toMatchObject({fraction: 1, over: true});
    expect(gaugeGeometry(-5, 0, 100)).toMatchObject({fraction: 0, under: true});
  });
  it('degenerate input gives fraction 0', () => {
    expect(gaugeGeometry(5, 3, 3).fraction).toBe(0);
    expect(gaugeGeometry(NaN, 0, 1).fraction).toBe(0);
  });
});

describe('split flow', () => {
  it('bands fill the source exactly and keep gaps between destinations', () => {
    const {bands, total} = splitFlowLayout([{label: 'Rent', value: 1500}, {label: 'Tax', value: 900}, {label: 'Save', value: 600}, {label: 'Skip', value: 0}], area, {gap: 10});
    expect(total).toBe(3000);
    expect(bands).toHaveLength(3);
    expect(bands[0].y0).toBe(0);
    expect(bands[2].y1).toBeCloseTo(500, 6);
    expect(bands[2].ty1).toBeCloseTo(500, 6);
    expect(bands[1].ty0 - bands[0].ty1).toBeCloseTo(10, 6);
    expect(bands.reduce((m, b) => m + b.share, 0)).toBeCloseTo(1, 9);
  });
  it('empty, negative-only and single', () => {
    expect(splitFlowLayout([], area).bands).toEqual([]);
    expect(splitFlowLayout([{label: 'a', value: -1}], area).total).toBe(0);
    const one = splitFlowLayout([{label: 'a', value: 5}], area, {gap: 10}).bands[0];
    expect([one.ty0, one.ty1]).toEqual([0, 500]);
  });
});

describe('histogram', () => {
  it('counts every finite value once, last bin includes the top edge', () => {
    const bins = histogramBins([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, null, NaN], {bins: 5});
    expect(bins).toHaveLength(5);
    expect(bins.reduce((m, b) => m + b.count, 0)).toBe(11);
    expect(bins[4].count).toBe(3);
  });
  it('negatives, single value, empty, range', () => {
    expect(histogramBins([-10, -5, 0, 5], {bins: 3}).reduce((m, b) => m + b.count, 0)).toBe(4);
    const one = histogramBins([7]);
    expect(one).toHaveLength(1);
    expect(one[0].count).toBe(1);
    expect(histogramBins([])).toEqual([]);
    expect(histogramBins([1, 2, 50], {bins: 2, range: [0, 10]}).reduce((m, b) => m + b.count, 0)).toBe(2);
    expect(histogramBins([], {bins: 2, range: [0, 10]})).toHaveLength(2);
  });
});

describe('bullet', () => {
  it('rows stack inside the area; negatives draw left of zero', () => {
    const {rows, zeroX, domain} = bulletLayout([{label: 'a', value: 70, target: 80, ranges: [50, 75, 100]}, {label: 'b', value: -20, target: 10}], area, {gap: 10});
    expect(rows[0].y).toBe(0);
    expect(rows[1].y + rows[1].h).toBeCloseTo(500, 6);
    expect(domain[0]).toBeLessThan(0);
    expect(rows[1].barX + rows[1].barW).toBeCloseTo(zeroX, 6);
    expect(rows[0].delta).toBe(-10);
    expect(rows[0].rangeEdges).toHaveLength(3);
    expect(rows[1].rangeEdges).toEqual([]);
  });
  it('no target gives null', () => {
    expect(bulletLayout([{label: 'a', value: 5}], area).rows[0].targetX).toBeNull();
    expect(bulletLayout([], area).rows).toEqual([]);
  });
});

describe('labeled scatter', () => {
  const w = (t: string): number => t.length * 8;
  it('skips null coordinates and maps size to radius', () => {
    const {points} = scatterPoints([{label: 'a', x: 1, y: 1, size: 1}, {label: 'b', x: null, y: 2}, {label: 'c', x: 3, y: 3, size: 4}], area, {rMin: 4, rMax: 12});
    expect(points.map((p) => p.label)).toEqual(['a', 'c']);
    expect(points[1].r).toBe(12);
    expect(points[0].r).toBeCloseTo(4 + 8 * 0.5, 6);
    expect(scatterPoints([], area, {rMin: 4, rMax: 12}).points).toEqual([]);
  });
  it('single point and equal coordinates stay finite', () => {
    const {points} = scatterPoints([{label: 'a', x: 5, y: 5}], area, {rMin: 4, rMax: 12});
    expect(Number.isFinite(points[0].px)).toBe(true);
    expect(Number.isFinite(points[0].py)).toBe(true);
  });
  it('12 close points: visible labels never overlap each other or the dots', () => {
    const items = Array.from({length: 12}, (_, i) => ({label: `Point ${i}`, x: 10 + (i % 4) * 0.6, y: 10 + Math.floor(i / 4) * 0.6, size: 1 + (i % 3)}));
    const {points} = scatterPoints(items, area, {rMin: 4, rMax: 10});
    const labels = placeScatterLabels(points, w, 16, area, {gap: 3});
    expect(labels).toHaveLength(12);
    const shown = labels.filter((l) => !l.hidden);
    let clashes = 0;
    for (let i = 0; i < shown.length; i++) for (let j = i + 1; j < shown.length; j++) if (overlap(shown[i], shown[j])) clashes++;
    expect(clashes).toBe(0);
    labels.forEach((l) => { expect(l.x).toBeGreaterThanOrEqual(-1e-6); expect(l.x + l.w).toBeLessThanOrEqual(1000 + 1e-6); });
  });
  it('maxLabels hides the smallest points and output is deterministic', () => {
    const items = Array.from({length: 6}, (_, i) => ({label: `P${i}`, x: i * 10, y: i * 10, size: i + 1}));
    const {points} = scatterPoints(items, area, {rMin: 4, rMax: 10});
    const a = placeScatterLabels(points, w, 16, area, {maxLabels: 3});
    const b = placeScatterLabels(points, w, 16, area, {maxLabels: 3});
    expect(a).toEqual(b);
    expect(a.filter((l) => l.hidden).map((l) => l.text).sort()).toEqual(['P0', 'P1', 'P2']);
  });
});

describe('formatNumber presets used by the charts', () => {
  it('prints the presets', () => {
    expect(formatNumber(1234, 'usd')).toBe('$1,234');
    expect(formatNumber(0.256, 'pct')).toBe('25.6%');
    expect(formatNumber(1500000, 'usdCompact')).toMatch(/^\$1\.5M$/);
    expect(formatNumber(12, 'delta')).toBe('+12');
    expect(formatNumber(-7, 'int')).toBe('\u22127');
    expect(formatNumber(0.5, {preset: 'pct', decimals: 0})).toBe('50%');
  });
});

const ok: Record<string, MoreChart> = {
  lollipop: {kind: 'lollipop', data: [{label: 'a', value: 1}, {label: 'b', value: null}]},
  dumbbell: {kind: 'dumbbell', items: [{label: 'a', from: 1, to: 2}]},
  bump: {kind: 'bump', x: [2023, 2024], series: [{name: 'a', values: [1, 2]}, {name: 'b', values: [2, null]}]},
  treemap: {kind: 'treemap', data: [{label: 'a', value: 1}]},
  calendar: {kind: 'calendar', days: [{date: '2026-01-01', value: 1}]},
  gauge: {kind: 'gauge', label: 'Goal', value: 40, max: 100, target: 60},
  flow: {kind: 'flow', source: 'Pay', items: [{label: 'a', value: 2}]},
  histogram: {kind: 'histogram', values: [1, 2, 3, null]},
  bullet: {kind: 'bullet', items: [{label: 'a', value: 1, target: 2, ranges: [1, 2, 3]}]},
  scatter: {kind: 'scatter', items: [{label: 'a', x: 1, y: 2}]},
};

describe('validateMoreChart', () => {
  it('accepts one valid sample of every kind (and covers every kind)', () => {
    expect(Object.keys(ok).sort()).toEqual([...MORE_CHART_KINDS].sort());
    Object.values(ok).forEach((c) => expect(validateMoreChart('f', 'chart', c)).toEqual([]));
  });
  it('item ids per kind', () => {
    expect(moreItemIds(ok.bump)).toEqual(['a', 'b']);
    expect(moreItemIds(ok.calendar)).toEqual(['2026-01-01']);
    expect(moreItemIds(ok.gauge)).toEqual(['Goal']);
    expect(moreItemIds({kind: 'histogram', values: [0, 10], bins: 2, format: 'int'})).toEqual(['0\u20135', '5\u201310']);
  });
  it('errors read file: path: message', () => {
    const cases: Array<[MoreChart, RegExp]> = [
      [{kind: 'dumbbell', items: []}, /^f: chart\.items: is empty/],
      [{kind: 'dumbbell', items: [{label: 'a', from: null, to: null}]}, /^f: chart\.items\[0\]: needs at least one of from \/ to/],
      [{kind: 'treemap', data: [{label: 'a', value: -1}]}, /^f: chart\.data\[0\]\.value: must be 0 or more/],
      [{kind: 'treemap', data: [{label: 'a', value: 1}, {label: 'a', value: 2}]}, /listed twice/],
      [{kind: 'calendar', days: [{date: '2026-02-30', value: 1}]}, /chart\.days\[0\]\.date: "2026-02-30" is not a real date/],
      [{kind: 'gauge', label: 'g', value: 1, min: 5, max: 5}, /chart\.max: must be greater than min/],
      [{kind: 'bump', x: [1, 2], series: [{name: 'a', values: [1]}]}, /has 1 values for 2 periods/],
      [{kind: 'histogram', values: [null]}, /has no numbers to count/],
      [{kind: 'scatter', items: [{label: 'a', x: 1, y: null}]}, /no point with both x and y/],
      [{kind: 'flow', source: ' ', items: [{label: 'a', value: 1}]}, /chart\.source: needs the name/],
      [{kind: 'bullet', items: [{label: '', value: 1}]}, /label must not be empty/],
      [{kind: 'lollipop', data: [{label: 'a', value: Infinity}]}, /must be a finite number or null/],
      [{kind: 'nope'} as unknown as MoreChart, /unknown chart kind "nope" \(valid: lollipop, dumbbell/],
    ];
    cases.forEach(([c, re]) => expect(validateMoreChart('f', 'chart', c).join('\n')).toMatch(re));
  });
  it('rejects absurd item counts', () => {
    const data = Array.from({length: 61}, (_, i) => ({label: `n${i}`, value: 1}));
    expect(validateMoreChart('f', 'chart', {kind: 'treemap', data}).join()).toMatch(/most a chart can show legibly/);
  });
});

describe('chartHeadline scene with the new kinds', () => {
  const scene = (chart: MoreChart, extra: Partial<SceneDefinition> = {}): SceneDefinition => ({id: 's', type: 'chartHeadline', duration: 8, title: 'Claim', chart, ...extra} as SceneDefinition);
  it('validates every kind and emphasis targets', () => {
    Object.values(ok).forEach((c) => expect(() => validateChartScene(scene(c))).not.toThrow());
    expect(() => validateChartScene(scene(ok.treemap, {emphasis: {steps: [{at: 1, focus: 'a'}]}}))).not.toThrow();
    expect(() => validateChartScene(scene(ok.treemap, {emphasis: {steps: [{at: 1, focus: 'zzz'}]}}))).toThrow(/not an item or series/);
  });
  it('throws the file: path: message form', () => {
    expect(() => validateChartScene(scene({kind: 'gauge', label: 'g', value: NaN}))).toThrow(/^Scene "s": chart\.value: must be a finite number/);
  });
});

describe('demo scenes', () => {
  it('cover every kind and validate', () => {
    CHART_MORE_DEMO_SCENES.forEach((sc) => expect(() => validateChartScene(sc)).not.toThrow());
    expect(CHART_MORE_DEMO_SCENES.map((sc) => (sc as {chart: {kind: string}}).chart.kind).sort()).toEqual([...MORE_CHART_KINDS].sort());
  });
});
