import {describe, expect, it} from 'vitest';
import {flowLayout, flowY} from '../../src/kit/charts/waterfallLayout';
import {consistentFormat} from '../../src/kit/text/consistentFormat';
import {rankWindow} from '../../src/kit/dataviz/rankWindow';
import {stackedShares} from '../../src/kit/charts/stackedParts';
import {resolveVerdict} from '../../src/kit/dataviz/verdict';
import {rankLineUpTo, rankPoints} from '../../src/kit/charts/rankPath';
import {stepPath} from '../../src/kit/charts/stepPath';
import {formatNumber} from '../../src/kit/text/format';

const first = {id: 's', label: 'Start', value: 100};

describe('waterfall layout', () => {
  it('runs totals into the end bar', () => {
    const l = flowLayout(first, [{id: 'a', label: 'A', delta: 20}, {id: 'b', label: 'B', delta: -50}], {label: 'End'});
    expect(l.total).toBe(70);
    expect(l.bars.map((b) => b.kind)).toEqual(['start', 'gain', 'drop', 'end']);
    expect(l.bars[2]).toMatchObject({from: 120, to: 70, value: -50});
    expect(l.bars[3]).toMatchObject({from: 0, to: 70, value: 70});
  });
  it('keeps negative running values inside the domain', () => {
    const l = flowLayout(first, [{id: 'a', label: 'A', delta: -160}]);
    expect([l.min, l.max, l.total]).toEqual([-60, 100, -60]);
    expect([flowY(l, 100), flowY(l, -60)]).toEqual([0, 1]);
  });
  it('handles empty steps and repeats exactly (no time or fps input)', () => {
    expect(flowLayout(first, []).bars).toHaveLength(1);
    expect(flowLayout(first, [], {label: 'End'}).total).toBe(100);
    expect(flowLayout(first, [])).toEqual(flowLayout(first, []));
  });
  it('rejects non-finite values', () => {
    expect(() => flowLayout(first, [{id: 'a', label: 'A', delta: NaN}])).toThrow(RangeError);
  });
});

describe('consistentFormat', () => {
  const show = (values: number[]) => values.map((v) => formatNumber(v, consistentFormat(values, 'usdCompact')));
  it('uses one unit and one decimal count', () => {
    expect(show([43800, 5000])).toEqual(['$43.8K', '$5.0K']);
    expect(show([43000, 5000])).toEqual(['$43K', '$5K']);
    expect(show([2500000, 43800])).toEqual(['$2,500.0K', '$43.8K']);
  });
  it('shows full digits when any value is under 1,000', () => {
    expect(show([43800, 900, 0])).toEqual(['$43,800', '$900', '$0']);
  });
  it('passes non-compact presets through', () => {
    expect(formatNumber(0.125, consistentFormat([0.125], 'pct'))).toBe('12.5%');
  });
});

describe('rankWindow', () => {
  it('keeps the highlight inside the window at every time and centres it at the end', () => {
    for (const count of [1, 8, 20, 60]) {
      for (let h = 0; h < count; h++) {
        for (let t = 0; t <= 2; t += 0.1) {
          const w = rankWindow(count, h, t);
          expect(w.visible).toBeLessThanOrEqual(8);
          expect(h).toBeGreaterThanOrEqual(w.offset - 1e-6);
          expect(h).toBeLessThanOrEqual(w.offset + w.visible - 1 + 1e-6);
        }
      }
    }
    expect(rankWindow(40, 20, 9).offset).toBeCloseTo(17);
  });
  it('is deterministic and stays at the top without a highlight', () => {
    expect(rankWindow(40, 20, 0.7)).toEqual(rankWindow(40, 20, 0.7));
    expect(rankWindow(40, -1, 5)).toEqual({offset: 0, visible: 8});
  });
});

describe('stackedShares', () => {
  const p = (value: number, i: number) => ({id: String(i), label: String(i), value});
  it('rounds percents to exactly 100', () => {
    const s = stackedShares([1, 1, 1].map(p));
    expect(s.map((x) => x.percent)).toEqual([34, 33, 33]);
    expect(s[2].x).toBeCloseTo(2 / 3);
  });
  it('handles a zero total and rejects negatives', () => {
    expect(stackedShares([p(0, 0)])[0].share).toBe(0);
    expect(() => stackedShares([p(-1, 0)])).toThrow(RangeError);
  });
});

describe('resolveVerdict', () => {
  it('picks the winner by direction', () => {
    expect(resolveVerdict(5, 3)).toEqual({winner: 'a', margin: 2});
    expect(resolveVerdict(5, 3, 'lower')).toEqual({winner: 'b', margin: 2});
  });
  it('handles ties and negative values', () => {
    expect(resolveVerdict(7, 7)).toEqual({winner: 'tie', margin: 0});
    expect(resolveVerdict(-10, -4)).toEqual({winner: 'b', margin: 6});
    expect(resolveVerdict(-10, -4, 'lower')).toEqual({winner: 'a', margin: 6});
    expect(() => resolveVerdict(NaN, 1)).toThrow(RangeError);
  });
});

describe('rank and step paths', () => {
  it('interpolates rank lines to the moving tip', () => {
    const pts = rankPoints([1, 3], 3, 100, 200);
    expect(rankLineUpTo(pts, 0)).toEqual([{x: 0, y: 0}]);
    expect(rankLineUpTo(pts, 0.5).pop()).toEqual({x: 50, y: 100});
    expect(rankLineUpTo(pts, 2).pop()).toEqual({x: 100, y: 200});
    expect(rankLineUpTo([], 1)).toEqual([]);
  });
  it('builds flat tiers with vertical risers', () => {
    const g = stepPath([{from: 0, value: 10}, {from: 50, value: 20}], 100, 200, 100);
    expect(g.points).toEqual([{x: 0, y: 50}, {x: 100, y: 50}, {x: 100, y: 0}, {x: 200, y: 0}]);
    expect(stepPath([], 1, 1, 1).d).toBe('');
    expect(() => stepPath([{from: 5, value: 1}, {from: 5, value: 2}], 10, 1, 1)).toThrow(RangeError);
  });
});
