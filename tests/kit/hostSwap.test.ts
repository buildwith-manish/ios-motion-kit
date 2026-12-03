import {describe, expect, it} from 'vitest';
import {hostState, hostSwapAmount, hostTimeline} from '../../src/kit/host/timing';

const beat = {at: 2, to: 'stunned' as const};

describe('hostSwapAmount', () => {
  it('dissolve passes the crossfade through unchanged', () => {
    for (const d of [0, 0.2, 0.5, 0.8, 1]) expect(hostSwapAmount(d, 'dissolve')).toBe(d);
    expect(hostSwapAmount(0.4)).toBe(0.4);
  });
  it('cut is a single 0 -> 1 step inside the dissolve window, at 30 and 60 fps', () => {
    const tl = hostTimeline(beat);
    for (const fps of [30, 60]) {
      const values: number[] = [];
      for (let f = 0; f < 5 * fps; f++) values.push(hostSwapAmount(hostState(beat, f / fps, fps).dissolve, 'cut'));
      expect(values.every((v) => v === 0 || v === 1)).toBe(true);
      const first = values.indexOf(1);
      expect(values.slice(first).every((v) => v === 1)).toBe(true);
      expect(first / fps).toBeGreaterThanOrEqual(tl.dissolveStart);
      expect(first / fps).toBeLessThanOrEqual(tl.dissolveEnd);
    }
  });
});
