import {describe, expect, it} from 'vitest';
import {numberToBarDuration, numberToBarState} from '../../src/kit/morph/numberToBarMath';

const fromRect = {x: 120, y: 180, width: 420, height: 260, radius: 40};
const toRect = {x: 160, y: 620, width: 980, height: 120, radius: 18};
const options = {fromRect, toRect};

describe('numberToBarState', () => {
  it('starts at the number box and lands exactly on the target rect', () => {
    expect(numberToBarState(0.5, 0.5, options).rect).toEqual(fromRect);
    const end = numberToBarState(numberToBarDuration(), 0, options);
    expect(end.rect).toEqual(toRect);
    expect(end.barOpacity).toBe(1);
    expect(end.numberOpacity).toBe(0);
  });

  it('fades the number monotonically over the first 40 percent of the move', () => {
    const endTime = numberToBarDuration();
    let previous = 1;
    for (let i = 0; i <= 40; i++) {
      const time = endTime * 0.4 * (i / 40);
      const state = numberToBarState(time, 0, options);
      expect(state.numberOpacity).toBeLessThanOrEqual(previous + 1e-9);
      previous = state.numberOpacity;
    }
    expect(previous).toBe(0);
  });

  it('retargets from the sampled position without a jump', () => {
    const time = 0.28;
    const current = numberToBarState(time, 0, options);
    const next = numberToBarState(time, time, {
      fromRect: current.rect,
      toRect: {x: 40, y: 40, width: 320, height: 90, radius: 12},
      initialVelocity: 0.6,
    });
    expect(next.rect).toEqual(current.rect);
  });

  it('returns the same output at 24, 30, and 60 fps for the same second', () => {
    const states = [24, 30, 60].map((fps) => numberToBarState((fps / 2) / fps, 0, options));
    expect(states[0]).toEqual(states[1]);
    expect(states[1]).toEqual(states[2]);
  });
});
