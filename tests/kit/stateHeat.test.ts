import {describe, expect, it} from 'vitest';
import {CANVAS, createTheme} from '../../src/kit/tokens';
import {
  STATE_IDS, stateGridPositions, stateRanks, stateRevealOrder, stateRevealTimes, stateTileEmphasis, stateTileProgress, valueColorIndex,
  makeColorScale,
} from '../../src/kit/map';
import {validateMapScene as validateScene} from '../../src/kit/scenes/mapSceneValidation';

const STATE_MAP_SAMPLE = Object.fromEntries(STATE_IDS.map((id, i) => [id, (i * 7) % 51]));

describe('stateGridPositions', () => {
  it('has every state and DC exactly once on distinct cells', () => {
    const cells = stateGridPositions();
    expect(cells).toHaveLength(51);
    expect(new Set(cells.map((c) => c.id)).size).toBe(51);
    expect(new Set(cells.map((c) => `${c.col},${c.row}`)).size).toBe(51);
    expect(STATE_IDS).toContain('DC');
    expect(cells.every((c) => c.col >= 0 && c.col < 11 && c.row >= 0 && c.row < 8)).toBe(true);
  });
});

describe('valueColorIndex', () => {
  it('clamps below and above the domain', () => {
    expect(valueColorIndex(-50, [0, 10], 5)).toBe(0);
    expect(valueColorIndex(10, [0, 10], 5)).toBe(4);
    expect(valueColorIndex(99, [0, 10], 5)).toBe(4);
  });
  it('returns -1 for missing values', () => {
    expect(valueColorIndex(null, [0, 10], 5)).toBe(-1);
    expect(valueColorIndex(undefined, [0, 10], 5)).toBe(-1);
    expect(valueColorIndex(NaN, [0, 10], 5)).toBe(-1);
  });
  it('uses the middle class when every value is equal', () => {
    expect(valueColorIndex(7, [7, 7], 5)).toBe(2);
  });
  it('puts the diverging midpoint in the middle class', () => {
    expect(valueColorIndex(0, [-10, 0, 10], 7)).toBe(3);
    expect(valueColorIndex(-10, [-10, 0, 10], 7)).toBe(0);
    expect(valueColorIndex(10, [-10, 0, 10], 7)).toBe(6);
  });
  it('agrees with makeColorScale classes', () => {
    const theme = createTheme({canvas: CANVAS.landscape30});
    const scale = makeColorScale(theme, {type: 'sequential', domain: [0, 100]});
    for (const v of [0, 13, 50, 77, 100, 140]) expect(scale.classes[valueColorIndex(v, [0, 100], scale.classes.length)].color).toBe(scale.color(v));
  });
});

describe('stateRevealOrder', () => {
  const data = {CA: 5, TX: 9, NY: 5, FL: null};
  it('is deterministic and covers all 51 states', () => {
    for (const o of ['value', 'rank', 'grid'] as const) {
      expect(stateRevealOrder(data, o)).toEqual(stateRevealOrder({...data}, o));
      expect(new Set(stateRevealOrder(data, o)).size).toBe(51);
    }
  });
  it('orders by value ascending, ties by id, missing last', () => {
    const o = stateRevealOrder(data, 'value');
    expect(o.slice(0, 3)).toEqual(['CA', 'NY', 'TX']);
    expect(o.indexOf('FL')).toBeGreaterThan(2);
  });
  it('orders by rank with rank 1 first', () => {
    expect(stateRanks(data)).toMatchObject({TX: 1, CA: 2, NY: 2});
    expect(stateRevealOrder(data, 'rank').slice(0, 3)).toEqual(['TX', 'CA', 'NY']);
  });
});

describe('fps independence', () => {
  it('reveal times are in seconds and tile progress depends only on time', () => {
    const order = stateRevealOrder(STATE_MAP_SAMPLE, 'rank');
    expect(stateRevealTimes(order, {start: 0.6, spread: 1.4})[order[50]]).toBeCloseTo(2, 9);
    for (const t of [0.5, 1, 2.5]) {
      const a = stateTileProgress(30 / 30 * t, 7, 51, {start: 0.6, spread: 1.4});
      const b = stateTileProgress((60 * t) / 60, 7, 51, {start: 0.6, spread: 1.4});
      expect(a).toBe(b);
    }
    expect(stateTileProgress(10, 50, 51, {start: 0.6, spread: 1.4})).toBeCloseTo(1, 3);
  });
});

describe('stateTileEmphasis', () => {
  it('scales and brightens highlighted tiles and dims the rest', () => {
    expect(stateTileEmphasis(['TX'], 'TX', 1).scale).toBeGreaterThan(1);
    expect(stateTileEmphasis(['TX'], 'CA', 1).dim).toBeGreaterThan(0);
    expect(stateTileEmphasis(undefined, 'CA', 1)).toEqual({scale: 1, dim: 0, lift: 0});
  });
});

describe('stateMap scene', () => {
  it('validates and rejects an unknown highlight', () => {
    const base = {id: 's', type: 'stateMap' as const, duration: 5, title: 't', data: {CA: 1}};
    expect(() => validateScene({...base, highlight: ['TX']})).not.toThrow();
    expect(() => validateScene({...base, highlight: ['ZZ']})).toThrow(/not a US state/);
  });
});
