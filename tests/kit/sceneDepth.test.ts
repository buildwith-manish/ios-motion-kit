import {describe, expect, it} from 'vitest';
import {sceneParallaxOffset} from '../../src/kit/scenes/SceneSequence';

describe('sceneParallaxOffset', () => {
  it('is identity at "off" regardless of depth or time', () => {
    expect(sceneParallaxOffset('off', 0.7, 3.2)).toEqual({x: 0, y: 0, scale: 1});
    expect(sceneParallaxOffset('off', 0, 0)).toEqual({x: 0, y: 0, scale: 1});
  });

  it('is a pure function of its inputs (same args -> same result)', () => {
    const a = sceneParallaxOffset('subtle', 0.7, 5.5);
    const b = sceneParallaxOffset('subtle', 0.7, 5.5);
    expect(a).toEqual(b);
  });

  it('does not move the focus plane (depth 0.5) the way it moves a layer further from it', () => {
    const focus = sceneParallaxOffset('subtle', 0.5, 4);
    const near = sceneParallaxOffset('subtle', 0.9, 4);
    expect(focus).toEqual({x: 0, y: 0, scale: focus.scale});
    expect(Math.abs(near.x) + Math.abs(near.y)).toBeGreaterThan(0);
  });

  it('"full" drifts further than "subtle" for the same depth and time', () => {
    const subtle = sceneParallaxOffset('subtle', 0.7, 6);
    const full = sceneParallaxOffset('full', 0.7, 6);
    expect(Math.abs(full.x) + Math.abs(full.y)).toBeGreaterThan(Math.abs(subtle.x) + Math.abs(subtle.y));
  });

  it('offsets stay within a small px/scale envelope (slow, subtle parallax, not a camera swing)', () => {
    for (const t of [0, 1.3, 7, 15.9, 42]) {
      const o = sceneParallaxOffset('full', 1, t);
      expect(Math.abs(o.x)).toBeLessThan(40);
      expect(Math.abs(o.y)).toBeLessThan(40);
      expect(Math.abs(o.scale - 1)).toBeLessThan(0.05);
    }
  });
});
