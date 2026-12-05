import {describe, expect, it} from 'vitest';
import {toggleThumbGeometry} from '../../src/kit/ui/motion';

const geometry = {thumb: 26, trackWidth: 60, trackHeight: 34, inset: 4};

describe('toggleThumbGeometry', () => {
  it('matches the existing toggle geometry when stretch is off', () => {
    for (const progress of [0, 0.25, 0.5, 1]) {
      expect(toggleThumbGeometry(progress, geometry)).toEqual({
        left: 4 + (60 - 34) * progress,
        width: 26,
      });
    }
  });

  it('peaks at the midpoint and pulls the trailing edge behind the leading edge', () => {
    const atCenter = toggleThumbGeometry(0.5, {...geometry, stretch: true});
    const beforeCenter = toggleThumbGeometry(0.2, {...geometry, stretch: true});
    const afterCenter = toggleThumbGeometry(0.8, {...geometry, stretch: true});
    const original = toggleThumbGeometry(0.5, geometry);
    expect(atCenter.width).toBeGreaterThan(beforeCenter.width);
    expect(atCenter.width).toBeGreaterThan(afterCenter.width);
    expect(atCenter.left).toBeLessThan(original.left);
    expect(atCenter.left + atCenter.width).toBeGreaterThan(original.left + original.width);
  });

  it('keeps the thumb inside the track throughout the spring', () => {
    for (let step = 0; step <= 100; step++) {
      const {left, width} = toggleThumbGeometry(step / 100, {...geometry, stretch: true});
      expect(left).toBeGreaterThanOrEqual(geometry.inset);
      expect(left + width).toBeLessThanOrEqual(geometry.trackWidth - geometry.inset + 1e-9);
    }
  });

  it('clamps progress outside the track endpoints', () => {
    expect(toggleThumbGeometry(-2, {...geometry, stretch: true})).toEqual(toggleThumbGeometry(0, {...geometry, stretch: true}));
    expect(toggleThumbGeometry(3, {...geometry, stretch: true})).toEqual(toggleThumbGeometry(1, {...geometry, stretch: true}));
  });
});
