import {describe, expect, it} from 'vitest';
import {flowLayout, flowY} from '../../src/kit/charts/waterfallLayout';
import {consistentFormat} from '../../src/kit/text/consistentFormat';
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
