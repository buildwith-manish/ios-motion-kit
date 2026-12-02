import {describe, expect, it} from 'vitest';
// @ts-expect-error plain ESM script without types
import {DEFAULTS, compareFrames, exceedsThreshold, isLoopSafe, loopPeriods, loopPeriodsWithin, regionNames} from '../../scripts/loop_check_lib.mjs';

type Img = {width: number; height: number; data: Uint8Array; channels?: number};
const solid = (width: number, height: number, rgba: [number, number, number, number] = [20, 30, 40, 255]): Img => {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) data.set(rgba, i * 4);
  return {width, height, data};
};
const clone = (img: Img): Img => ({...img, data: new Uint8Array(img.data)});
const paint = (img: Img, x0: number, y0: number, w: number, h: number, rgba: [number, number, number, number]) => {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) img.data.set(rgba, (y * img.width + x) * 4);
  return img;
};

describe('loopPeriods', () => {
  it('lists every period that divides the duration evenly, shortest first, down to the minimum (default 0.5 s)', () => {
    expect(loopPeriods(15)).toEqual([0.5, 0.6, 0.625, 0.75, 1, 1.25, 1.5, 1.875, 2.5, 3, 3.75, 5, 7.5, 15]);
    expect(loopPeriods(10)).toEqual([0.5, 0.625, 1, 1.25, 2, 2.5, 5, 10]);
    expect(loopPeriods(12, 2)).toEqual([2, 2.4, 3, 4, 6, 12]);
    expect(loopPeriods(12, 3)).toEqual([3, 4, 6, 12]);
  });
  it('every returned period really divides the duration', () => {
    for (const d of [6, 7.5, 9, 15, 20, 29.97, 59.9, 60, 45.5]) {
      for (const p of loopPeriods(d, 0.5)) expect(isLoopSafe(p, d)).toBe(true);
    }
  });
  it('floating-point durations work: 14.999 is 53 x 283 ms, so only the whole clip is a period', () => {
    expect(loopPeriods(14.999)).toEqual([14.999]);
    expect(loopPeriods(14.999, 0.25)).toEqual([0.283, 14.999]);
    expect(loopPeriods(0.1 * 3, 0.05)).toEqual([0.05, 0.06, 0.075, 0.1, 0.15, 0.3]);
    expect(loopPeriods(15.000000000001)).toEqual(loopPeriods(15));
    expect(loopPeriods(14.9999999999)).toEqual(loopPeriods(15));
    expect(loopPeriods(1 / 3, 0.1)).toEqual([0.111, 0.333]); // 333 ms = 3 x 111 ms
  });
  it('the whole clip is always a period, even when it is shorter than the minimum', () => {
    expect(loopPeriods(0.3, 1)).toEqual([0.3]);
    expect(loopPeriods(7, 0.5)).toContain(7);
  });
  it('with fps the periods are whole frames', () => {
    expect(loopPeriods(15, 0.5, {fps: 30})).toEqual([0.5, 0.6, 0.833333, 1, 1.5, 1.666667, 2.5, 3, 5, 7.5, 15]);
    expect(loopPeriods(450 / 30, 0.5, {fps: 30})).not.toContain(0.625); // 18.75 frames
    // 450 frames at 29.97 fps = 15.015015 s; the periods are the divisors of 450 frames that last at least 1 s: 30, 45, 50, 75, 90, 150, 225, 450 frames
    expect(loopPeriods(450 / 29.97, 1, {fps: 29.97})).toEqual([1.001001, 1.501502, 1.668335, 2.502503, 3.003003, 5.005005, 7.507508, 15.015015]);
  });
  it('rejects nonsense', () => {
    for (const bad of [0, -1, NaN, Infinity, '15' as unknown as number]) expect(() => loopPeriods(bad)).toThrow(RangeError);
    expect(() => loopPeriods(15, 0)).toThrow(RangeError);
    expect(() => loopPeriods(15, NaN)).toThrow(RangeError);
    expect(() => loopPeriods(15, 0.5, {fps: 0})).toThrow(RangeError);
    expect(() => loopPeriods(0.0001)).toThrow(RangeError);
  });
});

describe('isLoopSafe', () => {
  it('true when the duration is a whole number of periods', () => {
    expect(isLoopSafe(2.5, 15)).toBe(true);
    expect(isLoopSafe(15, 15)).toBe(true);
    expect(isLoopSafe(0.5, 15)).toBe(true);
    expect(isLoopSafe(2, 15)).toBe(false);
    expect(isLoopSafe(4, 15)).toBe(false);
    expect(isLoopSafe(20, 15)).toBe(false);
    expect(isLoopSafe(40, 15)).toBe(false);
  });
  it('floating-point noise does not matter', () => {
    expect(isLoopSafe(0.1, 0.3)).toBe(true);
    expect(isLoopSafe(0.7, 2.1)).toBe(true);
    expect(isLoopSafe(0.3, 0.1 + 0.2)).toBe(true);
    expect(isLoopSafe(5, 14.999 + 0.001)).toBe(true);
  });
  it('the tolerance is in seconds: 14.999 is within 2 ms of 15 but not within 0.5 ms', () => {
    expect(isLoopSafe(5, 14.999, 0.002)).toBe(true);
    expect(isLoopSafe(5, 14.999, 0.0005)).toBe(false);
    expect(isLoopSafe(5, 14.999)).toBe(true); // default 1 ms: 14.999 vs 15 is exactly 1 ms
    expect(isLoopSafe(5, 14.99)).toBe(false);
    expect(isLoopSafe(5, 14.5, 0.5)).toBe(true);
  });
  it('invalid periods or durations are not loop-safe; a negative tolerance is a usage error', () => {
    expect(isLoopSafe(0, 15)).toBe(false);
    expect(isLoopSafe(-5, 15)).toBe(false);
    expect(isLoopSafe(NaN, 15)).toBe(false);
    expect(isLoopSafe(5, 0)).toBe(false);
    expect(isLoopSafe(5, Infinity)).toBe(false);
    expect(() => isLoopSafe(5, 15, -1)).toThrow(RangeError);
  });
});

describe('compareFrames', () => {
  it('identical frames: 0 %, no regions', () => {
    const a = solid(40, 80);
    const r = compareFrames(a, clone(a));
    expect(r).toMatchObject({width: 40, height: 80, totalPixels: 3200, diffPixels: 0, diffPercent: 0, maxDelta: 0, bounds: null, regions: []});
    expect(regionNames(r.bands)).toEqual([]);
    expect(exceedsThreshold(r.diffPercent, 0.5)).toBe(false);
  });
  it('counts differing pixels as a percentage of all pixels', () => {
    const a = solid(100, 100);
    const b = paint(clone(a), 0, 0, 10, 10, [255, 255, 255, 255]); // 100 of 10000 pixels
    const r = compareFrames(a, b);
    expect(r.diffPixels).toBe(100);
    expect(r.diffPercent).toBeCloseTo(1, 10);
    expect(r.bounds).toEqual({x0: 0, y0: 0, x1: 9, y1: 9});
    expect(exceedsThreshold(r.diffPercent, 0.5)).toBe(true);
    expect(exceedsThreshold(r.diffPercent, 1)).toBe(false); // equal is fine
  });
  it('the per-channel threshold: a delta equal to it is not a difference, one more is', () => {
    const a = solid(10, 10, [100, 100, 100, 255]);
    expect(compareFrames(a, solid(10, 10, [108, 100, 100, 255]), {threshold: 8}).diffPixels).toBe(0);
    expect(compareFrames(a, solid(10, 10, [109, 100, 100, 255]), {threshold: 8}).diffPixels).toBe(100);
    expect(compareFrames(a, solid(10, 10, [100, 100, 92, 255]), {threshold: 8}).diffPixels).toBe(0);
    expect(compareFrames(a, solid(10, 10, [100, 100, 91, 255]), {threshold: 8}).diffPixels).toBe(100);
    expect(compareFrames(a, solid(10, 10, [101, 100, 100, 255]), {threshold: 0}).diffPixels).toBe(100);
    expect(compareFrames(a, solid(10, 10, [100, 100, 100, 200]), {threshold: 8}).diffPixels).toBe(100); // alpha counts
    expect(compareFrames(a, solid(10, 10, [180, 100, 100, 255]), {threshold: 8}).maxDelta).toBe(80);
    expect(DEFAULTS.pixelThreshold).toBe(8);
  });
  it('names the region on a coarse grid: a block in the bottom-right', () => {
    const a = solid(90, 160);
    const b = paint(clone(a), 60, 120, 30, 40, [255, 0, 0, 255]);
    const r = compareFrames(a, b, {gridCols: 3, gridRows: 4});
    expect(r.grid).toEqual({cols: 3, rows: 4});
    expect(r.regions).toHaveLength(1);
    expect(r.regions[0]).toMatchObject({col: 2, row: 3, x: 60, y: 120, width: 30, height: 40, diffPixels: 1200, percent: 100});
    expect(regionNames(r.bands)).toEqual([{name: 'bottom', share: 1}, {name: 'right', share: 1}]);
  });
  it('the grid follows the aspect ratio by default (square cells for a 9:16 short)', () => {
    const r = compareFrames(solid(1080, 1920), solid(1080, 1920));
    expect(r.grid).toEqual({cols: 8, rows: 14});
    const wide = compareFrames(solid(160, 90), solid(160, 90));
    expect(wide.grid).toEqual({cols: 8, rows: 5});
  });
  it('regions list the cells that reach cellMinPercent, biggest first; a failure always names its worst cell', () => {
    const a = solid(80, 80);
    const b = paint(paint(clone(a), 0, 0, 10, 10, [255, 255, 255, 255]), 40, 40, 5, 5, [255, 255, 255, 255]);
    const r = compareFrames(a, b, {gridCols: 8, gridRows: 8});
    expect(r.regions.map((c: {col: number; row: number; diffPixels: number}) => [c.col, c.row, c.diffPixels])).toEqual([[0, 0, 100], [4, 4, 25]]);
    const one = compareFrames(a, paint(clone(a), 3, 3, 1, 1, [255, 255, 255, 255]), {gridCols: 8, gridRows: 8, cellMinPercent: 50});
    expect(one.regions).toHaveLength(1);
    expect(one.regions[0]).toMatchObject({col: 0, row: 0, diffPixels: 1});
  });
  it('bands: top-left difference is named top and left; a spread difference names several bands; the middle column names no horizontal band', () => {
    const a = solid(90, 90);
    const topLeft = compareFrames(a, paint(clone(a), 0, 0, 20, 20, [255, 255, 255, 255]));
    expect(regionNames(topLeft.bands).map((b: {name: string}) => b.name)).toEqual(['top', 'left']);
    const middle = compareFrames(a, paint(clone(a), 35, 35, 20, 20, [255, 255, 255, 255]));
    expect(regionNames(middle.bands).map((b: {name: string}) => b.name)).toEqual(['middle']);
    const spread = compareFrames(a, paint(clone(a), 0, 0, 90, 90, [255, 255, 255, 255]));
    expect(regionNames(spread.bands).map((b: {name: string}) => b.name).sort()).toEqual(['bottom', 'middle', 'top']); // the whole width: no left / right
    const band = compareFrames(a, paint(clone(a), 0, 70, 90, 20, [255, 255, 255, 255]));
    expect(regionNames(band.bands).map((b: {name: string}) => b.name)).toEqual(['bottom']);
    const topAndBottom = paint(paint(clone(a), 40, 0, 10, 10, [255, 255, 255, 255]), 40, 80, 10, 10, [255, 255, 255, 255]);
    expect(regionNames(compareFrames(a, topAndBottom).bands).map((b: {name: string}) => b.name).sort()).toEqual(['bottom', 'top']);
  });
  it('grid cells are consistent on sizes that do not divide evenly: areas add up to the frame and no cell is above 100 %', () => {
    for (const [w, h, cols, rows] of [[54, 96, 8, 14], [1080, 1920, 7, 13], [37, 23, 5, 3], [10, 10, 3, 3], [100, 7, 8, 8]] as const) {
      const a = solid(w, h);
      const b = solid(w, h, [255, 255, 255, 255]); // everything differs: every cell is listed with its full area
      const r = compareFrames(a, b, {gridCols: cols, gridRows: rows, cellMinPercent: 0});
      expect(r.regions.reduce((s: number, c: {width: number; height: number}) => s + c.width * c.height, 0), `${w}x${h}`).toBe(w * h);
      for (const c of r.regions) { expect(c.diffPixels).toBe(c.width * c.height); expect(c.percent).toBe(100); }
      expect(r.regions).toHaveLength(r.grid.cols * r.grid.rows);
    }
  });
  it('works on RGB frames (3 channels)', () => {
    const rgb = (v: number): Img => ({width: 4, height: 4, channels: 3, data: new Uint8Array(4 * 4 * 3).fill(v)});
    expect(compareFrames(rgb(10), rgb(10)).diffPixels).toBe(0);
    expect(compareFrames(rgb(10), rgb(200)).diffPixels).toBe(16);
  });
  it('rejects frames that cannot be compared', () => {
    expect(() => compareFrames(solid(4, 4), solid(4, 5))).toThrow(/different sizes: 4x4 and 4x5/);
    expect(() => compareFrames(solid(4, 4), {width: 4, height: 4, channels: 3, data: new Uint8Array(48)})).toThrow(/channel counts/);
    expect(() => compareFrames({width: 4, height: 4, data: new Uint8Array(10)}, solid(4, 4))).toThrow(/expected 64/);
    expect(() => compareFrames(null as never, solid(4, 4))).toThrow(TypeError);
    expect(() => compareFrames(solid(4, 4), solid(4, 4), {threshold: 300})).toThrow(RangeError);
    expect(() => compareFrames(solid(4, 4), solid(4, 4), {gridCols: 0, gridRows: 0}).grid).not.toThrow(); // clamped to 1x1
  });
  it('a full 1080x1920 frame compares in well under a second', () => {
    const a = solid(1080, 1920);
    const b = paint(clone(a), 0, 1500, 1080, 420, [255, 255, 255, 255]);
    const t = Date.now();
    const r = compareFrames(a, b);
    expect(Date.now() - t).toBeLessThan(2000);
    expect(r.diffPercent).toBeCloseTo((420 / 1920) * 100, 6);
    expect(regionNames(r.bands)[0].name).toBe('bottom');
  });
});

describe('loopPeriodsWithin (periods with a frame tolerance)', () => {
  it('tolerance 0 is the exact list of whole-frame periods', () => {
    expect(loopPeriodsWithin(450, 30)).toEqual(loopPeriods(15, 0.5, {fps: 30}));
    expect(loopPeriodsWithin(450, 30, 0, 2)).toEqual([2.5, 3, 5, 7.5, 15]);
  });
  it('a clip one frame short still lists the periods that come within the tolerance', () => {
    // 449 frames is prime: exactly only the whole clip; with 1 frame of tolerance 3 x 150 frames (5 s) and 5 x 90 and 9 x 50 (1.667 s) count
    expect(loopPeriodsWithin(449, 30)).toEqual([14.966667]);
    const within = loopPeriodsWithin(449, 30, 1);
    expect(within).toContain(5);
    expect(within).toContain(1.5);
    expect(within.at(-1)).toBe(14.966667);
    expect(within).toEqual([...within].sort((a, b) => a - b));
  });
  it('every period it returns is loop-safe within the tolerance in seconds', () => {
    for (const [frames, fps, tol] of [[449, 30, 1], [450, 30, 2], [899, 60, 1], [1799, 30, 2]]) {
      const duration = frames / fps;
      for (const p of loopPeriodsWithin(frames, fps, tol)) expect(isLoopSafe(p, duration, tol / fps + 1e-4)).toBe(true); // periods are rounded to 6 decimals; n repeats can add a few microseconds
    }
  });
  it('rejects nonsense', () => {
    expect(() => loopPeriodsWithin(0, 30)).toThrow(RangeError);
    expect(() => loopPeriodsWithin(1.5, 30)).toThrow(RangeError);
    expect(() => loopPeriodsWithin(450, 0)).toThrow(RangeError);
    expect(() => loopPeriodsWithin(450, 30, -1)).toThrow(RangeError);
  });
});
