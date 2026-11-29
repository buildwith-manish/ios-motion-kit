import {describe, expect, it} from 'vitest';
import {decimalsOf, difference, percentChange, rankOf, roundedShares, roundTo, share, total} from '../../src/kit/data/derive';
import {bindDatasetIds, bindPaths, resolveBind} from '../../src/kit/project/bind';
import {isFigureSet, validateFigureSet} from '../../src/kit/data/figures';
import {diffReport, formatDiffReport, pathReads, scenesUsing, type DiffProject} from '../../src/kit/data/diff';

describe('rounding', () => {
  it('rounds half away from zero, no float noise, no -0', () => {
    expect(roundTo(1.005, 2)).toBe(1.01);
    expect(roundTo(-2.5, 0)).toBe(-3);
    expect(roundTo(2.5, 0)).toBe(3);
    expect(Object.is(roundTo(-0.4, 0), 0)).toBe(true);
    expect(() => roundTo(1, 1.5)).toThrow();
    expect(decimalsOf(1.25)).toBe(2);
    expect(decimalsOf(98)).toBe(0);
  });
});

describe('derived values', () => {
  it('difference and percent change, with zeros', () => {
    expect(difference(125, 100, 0)).toBe(25);
    expect(difference(0.3, 0.1, 1)).toBe(0.2);
    expect(percentChange(100, 125, 1)).toBe(25);
    expect(percentChange(200, 150, 0)).toBe(-25);
    expect(percentChange(0, 5, 1)).toBeNull();
    expect(percentChange(5, 0, 1)).toBe(-100);
    expect(percentChange(-100, -50, 0)).toBe(50);
    expect(difference(NaN, 1, 0)).toBeNull();
  });
  it('total and share, with zeros and empty', () => {
    expect(total([0.1, 0.2, 0.3], 1)).toBe(0.6);
    expect(total([], 0)).toBeNull();
    expect(total([0, 0], 0)).toBe(0);
    expect(share(1, 3, 1)).toBe(33.3);
    expect(share(0, 50, 0)).toBe(0);
    expect(share(5, 0, 0)).toBeNull();
  });
  it('rank handles ties three ways and both orders', () => {
    const v = [90, 80, 80, 70];
    expect(rankOf(90, v)).toBe(1);
    expect(rankOf(80, v)).toBe(2);
    expect(rankOf(70, v)).toBe(4);
    expect(rankOf(70, v, 'desc', 'dense')).toBe(3);
    expect(rankOf(80, v, 'desc', 'max')).toBe(3);
    expect(rankOf(70, v, 'asc')).toBe(1);
    expect(rankOf(5, v)).toBeNull();
    expect(rankOf(0, [0, 0, 0])).toBe(1);
  });
  it('roundedShares always add up to 100', () => {
    const s = roundedShares([1, 1, 1], 0)!;
    expect(s.reduce((a, b) => a + b, 0)).toBe(100);
    expect(roundedShares([0, 0], 0)).toBeNull();
    expect(roundedShares([50, 50], 1)).toEqual([50, 50]);
    expect(roundedShares([2, 1], 1)!.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 9);
  });
});

const ds = {rent: {rows: [{label: 'A', value: 10}, {label: 'B', value: 6}, {label: 'C', value: 4}], before: 100, after: 125, none: 0}};
describe('derived bind', () => {
  it('resolves diff, pct, total, share, rank', () => {
    expect(resolveBind('diff(rent.after, rent.before, 0)', ds)).toEqual({ok: true, value: 25});
    expect(resolveBind('pct(rent.before, rent.after, 1)', ds)).toEqual({ok: true, value: 25});
    expect(resolveBind('total(rent.rows, 0)', ds)).toEqual({ok: true, value: 20});
    expect(resolveBind('share(rent.rows.1.value, total(rent.rows, 0), 0)', ds)).toEqual({ok: true, value: 30});
    expect(resolveBind('rank(rent.rows.2.value, rent.rows)', ds)).toEqual({ok: true, value: 3});
  });
  it('fails with a clear message', () => {
    const r1 = resolveBind('pct(rent.none, rent.after, 1)', ds);
    expect(r1.ok).toBe(false);
    expect(!r1.ok && r1.error).toContain('zero base');
    expect(resolveBind('diff(rent.after, rent.before)', ds)).toMatchObject({ok: false});
    expect(resolveBind('wat(rent.after)', ds)).toMatchObject({ok: false});
    expect(resolveBind('diff(rent.nope, rent.before, 0)', ds)).toMatchObject({ok: false});
  });
  it('plain paths and ids are unchanged', () => {
    expect(resolveBind('rent.rows.0.value', ds)).toEqual({ok: true, value: 10});
    expect(bindDatasetIds('rent.rows.0.value')).toEqual(['rent']);
    expect(bindDatasetIds('diff(a.x, b.y, 0)')).toEqual(['a', 'b']);
    expect(bindPaths('pct(a.x, total(b.rows, 0), 1)')).toEqual(['a.x', 'b.rows']);
  });
});

const good = {asOf: '2026-11-01', source: 'BLS', decimals: 1, total: 20.5, rows: [{label: 'A', value: 10.5, rank: 1, share: 51.2}, {label: 'B', value: 6, rank: 2, share: 29.3}, {label: 'C', value: 4, rank: 3, share: 19.5}]};
describe('validateFigureSet', () => {
  it('passes a consistent set and ignores non-sets', () => {
    expect(validateFigureSet('rent', good)).toEqual([]);
    expect(isFigureSet({a: 1})).toBe(false);
    expect(validateFigureSet('x', {a: 1})).toEqual([]);
  });
  it('names dataset and field for each problem', () => {
    const bad = {...good, total: 25, rows: [{label: 'A', value: 10.55, rank: 2, share: 51.2}, {label: 'B', value: 6, rank: 2}, {label: 'C', value: 4, rank: 3}]};
    const f = validateFigureSet('rent', bad).map((i) => `${i.dataset}:${i.field}`);
    expect(f).toContain('rent:total');
    expect(f).toContain('rent:rows.0.value');
    expect(f).toContain('rent:rows.0.rank');
  });
  it('accepts tied ranks and zero values', () => {
    const t = {asOf: '2026-01-01', source: 's', rows: [{value: 5, rank: 1}, {value: 5, rank: 1}, {value: 0, rank: 3}]};
    expect(validateFigureSet('t', t)).toEqual([]);
    expect(validateFigureSet('t', {...t, rows: [{value: 5, rank: 1}, {value: 5, rank: 2}]}).map((i) => i.field)).toEqual(['rows.1.rank']);
  });
  it('requires as-of and source, with manifest fallback', () => {
    const {asOf, source, ...rest} = good;
    expect(validateFigureSet('rent', rest).map((i) => i.field)).toEqual(['asOf', 'source']);
    expect(validateFigureSet('rent', rest, {asOf: '2026-02-30x', source: 'x'}).map((i) => i.field)).toEqual(['asOf']);
    expect(validateFigureSet('rent', rest, {asOf: '2026-02-01', source: 'BLS'})).toEqual([]);
  });
  it('flags mixed display styles and bad shares', () => {
    const m = {asOf: '2026-01-01', source: 's', rows: [{value: 1, display: '$43.8K'}, {value: 2, display: '$43,800'}, {value: 3, display: '$12.1K'}]};
    expect(validateFigureSet('m', m).map((i) => i.field)).toEqual(['rows.1.display']);
    const s = {asOf: '2026-01-01', source: 's', rows: [{value: 1, share: 50}, {value: 1, share: 40}]};
    expect(validateFigureSet('s', s).map((i) => i.field)).toContain('rows.share');
  });
});

const project: DiffProject = {scenes: [
  {id: 'count', params: {rows: 'rent.rows'}},
  {id: 'move', bind: {before: 'rent.before', after: 'rent.after', change: 'pct(rent.before, rent.after, 1)'}},
  {id: 'top3', bind: {rows: 'rent.rows.0:2'}},
  {id: 'other', bind: {x: 'other.value'}},
]};
describe('data diff', () => {
  const next = {...ds.rent, after: 150, rows: [{label: 'A', value: 12}, {label: 'B', value: 6}, {label: 'C', value: 4}]};
  it('maps changed figures to scenes, slices included', () => {
    expect(pathReads('rent.rows.0:2', 'rent', 'rent'.length ? 'rows.1.value' : '')).toBe(true);
    expect(pathReads('rent.rows.0:2', 'rent', 'rows.2.value')).toBe(false);
    expect(scenesUsing(project, 'rent', 'after')).toEqual(['move']);
    expect(scenesUsing(project, 'rent', 'rows.0.value')).toEqual(['count', 'top3']);
    expect(scenesUsing(project, 'rent', 'rows.2.value')).toEqual(['count']);
  });
  it('reports old/new, delta and the on-screen values that moved', () => {
    const r = diffReport('rent', ds.rent, next, project);
    expect(r.changes.map((c) => c.path)).toEqual(['rows.0.value', 'after']);
    expect(r.changes[0]).toMatchObject({old: 10, new: 12, delta: 2, pct: 20, label: 'A', scenes: ['count', 'top3']});
    expect(r.bound.map((b) => `${b.scene}.${b.field}`)).toEqual(['move.after', 'move.change', 'top3.rows']);
    expect(r.bound.find((b) => b.field === 'change')).toMatchObject({old: 25, new: 50});
    expect(formatDiffReport(r)).toContain('rows.0.value (A): 10 -> 12 (+2, +20%)  scenes: count, top3');
  });
  it('no changes, added and removed rows', () => {
    expect(diffReport('rent', ds.rent, ds.rent, project).changes).toEqual([]);
    const r = diffReport('rent', ds.rent, {...ds.rent, rows: ds.rent.rows.slice(0, 2)}, project);
    expect(r.changes.some((c) => c.kind === 'removed' && c.path.startsWith('rows.2'))).toBe(true);
  });
});
