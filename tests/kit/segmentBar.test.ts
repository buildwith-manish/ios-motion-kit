import {describe, expect, it} from 'vitest';
import {clampSliver, heroSegmentRect, minSliverWidth, resolveSegmentValues, segmentBarLayout, type SegmentBarSpec} from '../../src/kit/charts/segmentBar';

const spec = (over: Partial<SegmentBarSpec> = {}): SegmentBarSpec => ({
  total: 1000,
  hero: 'left',
  segments: [
    {id: 'a', label: 'Rent', value: 400},
    {id: 'b', label: 'Food', value: 300},
    {id: 'left', label: 'Left', value: 'remainder'},
  ],
  ...over,
});

describe('segmentBar share maths', () => {
  it('works out the remainder and the shares', () => {
    expect(resolveSegmentValues(spec())).toEqual([400, 300, 300]);
    const l = segmentBarLayout(spec(), 1000);
    expect(l.places.map((p) => p.trueShare)).toEqual([0.4, 0.3, 0.3]);
    expect(l.places.map((p) => p.percent).reduce((a, b) => a + b, 0)).toBe(100);
  });
  it('lays segments edge to edge over the width', () => {
    const l = segmentBarLayout(spec(), 800);
    expect(l.places[0].x).toBe(0);
    expect(l.places[1].x).toBeCloseTo(l.places[0].width);
    expect(l.places[2].x + l.places[2].width).toBeCloseTo(800);
    expect(l.totalX).toBe(800);
    expect(l.overflowPx).toBe(0);
  });
  it('rejects bad input', () => {
    expect(() => segmentBarLayout(spec({total: 0}), 100)).toThrow(RangeError);
    expect(() => segmentBarLayout(spec({hero: 'nope'}), 100)).toThrow(RangeError);
    expect(() => segmentBarLayout(spec({segments: [{id: 'a', label: 'A', value: -5}, {id: 'h', label: 'H', value: 'remainder'}], hero: 'h'}), 100)).toThrow(RangeError);
    expect(() => segmentBarLayout(spec({hero: 'h', segments: [{id: 'a', label: 'A', value: 900}, {id: 'h', label: 'H', value: 200}]}), 100)).toThrow(RangeError);
  });
});

describe('segmentBar minimum sliver', () => {
  const tiny = (over: Partial<SegmentBarSpec> = {}) =>
    spec({segments: [{id: 'a', label: 'Rent', value: 600}, {id: 'b', label: 'Food', value: 395}, {id: 'left', label: 'Left', value: 'remainder'}], ...over});
  it('is off by default', () => {
    const l = segmentBarLayout(tiny(), 1000);
    expect(l.places[2].width).toBeCloseTo(5);
    expect(l.sliverActive).toBe(false);
  });
  it('clamps the hero up to max(px, fraction * width) and keeps the true value', () => {
    expect(minSliverWidth(1000, 12, 0.02)).toBe(20);
    const l = segmentBarLayout(tiny({minSliverPx: 12, minSliverFraction: 0.02}), 1000);
    const hero = l.places[2];
    expect(hero.width).toBeCloseTo(20);
    expect(hero.clamped).toBe(true);
    expect(hero.value).toBe(5);
    expect(hero.trueShare).toBe(0.005);
    expect(l.sliverActive).toBe(true);
    expect(hero.x + hero.width).toBeCloseTo(1000);
  });
  it('does not touch a hero that is already wide enough, and never clamps zero', () => {
    expect(segmentBarLayout(spec({minSliverPx: 20}), 1000).sliverActive).toBe(false);
    expect(clampSliver(0, 20)).toEqual({width: 0, clamped: false});
    expect(clampSliver(5, 20)).toEqual({width: 20, clamped: true});
  });
});

describe('segmentBar negative remainder', () => {
  const over = () => spec({segments: [{id: 'a', label: 'Rent', value: 700}, {id: 'b', label: 'Food', value: 500}, {id: 'left', label: 'Left', value: 'remainder'}]});
  it('keeps true scale and overflows past the total mark', () => {
    const l = segmentBarLayout(over(), 1000);
    const hero = l.places[2];
    expect(hero.value).toBe(-200);
    expect(hero.negative).toBe(true);
    expect(hero.percent).toBe(-20);
    expect(l.totalX).toBe(1000);
    expect(l.overflowPx).toBeCloseTo(200);
    expect(hero.x).toBeCloseTo(1000);
    expect(hero.width).toBeCloseTo(200);
    expect(l.extent).toBeCloseTo(1200);
    expect(l.places[1].x + l.places[1].width).toBeCloseTo(1200);
  });
  it('scales a huge overflow down to the cap', () => {
    const l = segmentBarLayout(spec({overflowCap: 0.25, segments: [{id: 'a', label: 'A', value: 3000}, {id: 'left', label: 'Left', value: 'remainder'}]}), 1000);
    expect(l.extent).toBeCloseTo(1250);
    expect(l.places[1].width / l.totalX).toBeCloseTo(2); // overflow : total stays the true 2000 : 1000
  });
});

describe('segmentBar hero rect', () => {
  it('is the hero in bar space, shifted by the origin', () => {
    expect(heroSegmentRect(spec(), 1000, 120)).toEqual({x: 700, y: 0, width: 300, height: 120});
    expect(heroSegmentRect(spec(), 1000, 120, {x: 50, y: 10})).toEqual({x: 750, y: 10, width: 300, height: 120});
  });
  it('is the overflow for a negative remainder and undefined without a hero', () => {
    const r = heroSegmentRect(spec({segments: [{id: 'a', label: 'A', value: 1200}, {id: 'left', label: 'L', value: 'remainder'}]}), 1000, 100);
    expect(r?.x).toBeCloseTo(1000);
    expect(r?.width).toBeCloseTo(200);
    expect(heroSegmentRect(spec({hero: undefined, segments: [{id: 'a', label: 'A', value: 400}, {id: 'b', label: 'B', value: 600}]}), 1000, 100)).toBeUndefined();
  });
});
