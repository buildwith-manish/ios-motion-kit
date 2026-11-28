import {describe, expect, it} from 'vitest';
import {barGrow, barHeights, orbitAt, selectRenderer} from '../../src/kit/hero3d/pure';
// @ts-ignore plain .mjs script, no types
import {isBlankFrame, lumaStd} from '../../scripts/kit_hero3d_check.mjs';

describe('orbitAt', () => {
  it('is deterministic and pure', () => {
    expect(orbitAt(45, 30)).toEqual(orbitAt(45, 30));
  });
  it('starts at startDeg and keeps the radius', () => {
    const p = orbitAt(0, 30, {radius: 5, startDeg: 10});
    expect(p.azimuthDeg).toBeCloseTo(10, 5);
    const q = orbitAt(100, 30, {radius: 5});
    expect(Math.hypot(q.position[0], q.position[2])).toBeCloseTo(5, 4);
  });
  it('stays inside the sweep and moves slowly', () => {
    for (let f = 0; f < 600; f += 7) expect(Math.abs(orbitAt(f, 30).azimuthDeg - -14)).toBeLessThanOrEqual(22.0001);
    expect(Math.abs(orbitAt(31, 30).azimuthDeg - orbitAt(30, 30).azimuthDeg)).toBeLessThan(1);
  });
});

describe('barHeights', () => {
  it('scales to maxH and floors at minH', () => {
    expect(barHeights([1, 2, 4], 1.6, 0.12)).toEqual([0.4, 0.8, 1.6]);
    expect(barHeights([0.001, 10], 1.6, 0.12)[0]).toBe(0.12);
  });
  it('handles empty, zero and bad input', () => {
    expect(barHeights([])).toEqual([]);
    expect(barHeights([0, 0], 1.6, 0.12)).toEqual([0.12, 0.12]);
    expect(barHeights([NaN, 2, -1], 1, 0.1)).toEqual([0.1, 1, 0.1]);
  });
  it('grows 0..1, staggered', () => {
    expect(barGrow(0, 0)).toBe(0);
    expect(barGrow(100, 0)).toBe(1);
    expect(barGrow(10, 2)).toBeLessThan(barGrow(10, 0));
  });
});

describe('selectRenderer', () => {
  it('uses three only when real3d and webgl', () => {
    expect(selectRenderer({real3d: true, webgl: true})).toBe('three');
    expect(selectRenderer({real3d: true, webgl: false})).toBe('css');
    expect(selectRenderer({real3d: false, webgl: true})).toBe('css');
    expect(selectRenderer({real3d: false, webgl: false})).toBe('css');
  });
});

describe('isBlankFrame', () => {
  it('flags a single colour and passes varied pixels', () => {
    expect(isBlankFrame(new Uint8Array(3 * 100).fill(20))).toBe(true);
    const v = new Uint8Array(3 * 100);
    for (let i = 0; i < v.length; i++) v[i] = (i * 37) % 256;
    expect(isBlankFrame(v)).toBe(false);
    expect(lumaStd(new Uint8Array(0))).toBe(0);
  });
});
