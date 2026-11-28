import {describe, expect, it} from 'vitest';
import {blurFromVelocity} from '../../src/kit/motion';

describe('blurFromVelocity', () => {
  it('is zero at or below 1 px/frame', () => {
    expect(blurFromVelocity(0, 1).length).toBe(0);
    expect(blurFromVelocity({x: 3, y: 3}, {x: 3, y: 3})).toEqual({dx: 0, dy: 0, length: 0});
  });
  it('scales by shutter', () => {
    expect(blurFromVelocity({x: 0}, {x: 24}, {max: 14, shutter: 0.5})).toEqual({dx: 12, dy: 0, length: 12});
    expect(blurFromVelocity(0, 10, {shutter: 2}).length).toBe(10);
    expect(blurFromVelocity(0, 10, {shutter: 0}).length).toBe(0);
  });
  it('caps at max and never above 20', () => {
    expect(blurFromVelocity(0, 100, {max: 8}).length).toBe(8);
    expect(blurFromVelocity(0, 500, {max: 50}).length).toBe(20);
  });
  it('follows the direction of travel, sign included', () => {
    const v = blurFromVelocity({x: 10, y: 10}, {x: 7, y: 6}, {shutter: 1});
    expect(v.dx).toBeCloseTo(-3, 6);
    expect(v.dy).toBeCloseTo(-4, 6);
    expect(v.length).toBeCloseTo(5, 6);
  });
  it('is deterministic and safe on bad input', () => {
    expect(blurFromVelocity(0, 9)).toEqual(blurFromVelocity(0, 9));
    expect(blurFromVelocity(NaN, 5).length).toBe(0);
    expect(blurFromVelocity(0, Infinity).length).toBe(0);
  });
});
