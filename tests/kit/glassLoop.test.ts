import {describe, expect, it} from 'vitest';
import {shimmerLoopState, shimmerState} from '../../src/kit/glass/glassStyle';
import {heartbeat, heartbeatAt, idleDrift, idleDriftAt, microEvent, microEventAt, phaseOffset} from '../../src/kit/motion/ios';
import {loopLengthCheck, loopSeam} from '../../src/kit/qa/loop';

const close = (a: {x: number; opacity: number}, b: {x: number; opacity: number}) => {
  expect(a.x).toBeCloseTo(b.x, 6);
  expect(a.opacity).toBeCloseTo(b.opacity, 9);
};

describe('shimmerLoopState', () => {
  it('repeats every `every` seconds and rests in between', () => {
    for (const t of [0.05, 0.2, 0.31, 1.7]) {
      close(shimmerLoopState(t + 3, 3, 0.3), shimmerLoopState(t, 3, 0.3));
      close(shimmerLoopState(t + 30, 3, 0.3), shimmerLoopState(t, 3, 0.3));
    }
    expect(shimmerLoopState(1.5, 3, 0.3).opacity).toBe(0);
    expect(shimmerLoopState(0.15, 3, 0.3).opacity).toBeCloseTo(1, 5);
  });
  it('matches the one-shot sweep inside the first cycle', () => {
    close(shimmerLoopState(0.1, 3, 0.3), shimmerState(0.1, 0, 0.3));
  });
  it('phase moves the sweep per element, also before time 0', () => {
    close(shimmerLoopState(1.15, 3, 0.3, 1), shimmerLoopState(0.15, 3, 0.3));
    expect(shimmerLoopState(0.05, 3, 0.3, 1).opacity).toBe(0);
    close(shimmerLoopState(-1.85, 3, 0.3, 0), shimmerLoopState(1.15, 3, 0.3));
  });
  it('an invalid period never shows the band', () => {
    expect(shimmerLoopState(0.1, 0, 0.3).opacity).toBe(0);
  });
});

describe('phaseOffset and the per-element helpers', () => {
  it('spreads count elements evenly over one period', () => {
    expect([0, 1, 2, 3].map((i) => phaseOffset(i, 2, 4))).toEqual([0, 0.5, 1, 1.5]);
  });
  it('without a count it stays inside the period and never repeats an offset', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 50; i++) {
      const o = phaseOffset(i, 2.5);
      expect(o).toBeGreaterThanOrEqual(0);
      expect(o).toBeLessThan(2.5);
      seen.add(o.toFixed(9));
    }
    expect(seen.size).toBe(50);
  });
  it('index 0 with a count is the plain function; other indices differ', () => {
    expect(idleDriftAt(3.3, 0, 24, 5)).toBe(idleDrift(3.3, 24));
    expect(heartbeatAt(3.3, 0, 2, 0.015, 5)).toBe(heartbeat(3.3, 2, 0.015));
    expect(microEventAt(0.1, 0, 2.5, 0.3, 5)).toBe(microEvent(0.1, 2.5, 0.3));
    expect(idleDriftAt(3.3, 1, 24, 5)).not.toBeCloseTo(idleDriftAt(3.3, 0, 24, 5), 3);
    expect(heartbeatAt(3.1, 1, 2, 0.015, 5)).not.toBeCloseTo(heartbeatAt(3.1, 0, 2, 0.015, 5), 4);
  });
  it('microEvent pulses fire one after another with an even spread', () => {
    // 5 elements, cadence 2.5 s: element i peaks at t = 0.15 + 2.5 - offset_i (mod cadence), so no two peak together.
    const peaks = [0, 1, 2, 3, 4].map((i) => {
      let best = 0, at = 0;
      for (let f = 0; f < 150; f++) { const v = microEventAt(f / 60, i, 2.5, 0.3, 5); if (v > best) { best = v; at = f / 60; } }
      return at;
    });
    expect(new Set(peaks.map((p) => p.toFixed(2))).size).toBe(5);
  });
  it('every helper stays periodic in its own period for any element', () => {
    for (const i of [0, 1, 3, 7]) for (const t of [0.4, 1.9, 6.1]) {
      expect(idleDriftAt(t + 10, i, 10)).toBeCloseTo(idleDriftAt(t, i, 10), 9);
      expect(heartbeatAt(t + 2, i, 2)).toBeCloseTo(heartbeatAt(t, i, 2), 9);
      expect(microEventAt(t + 2.5, i, 2.5, 0.3)).toBeCloseTo(microEventAt(t, i, 2.5, 0.3), 9);
    }
  });
});

describe('loopLengthCheck', () => {
  it('a 10 s clip is a whole number of 2, 2.5, 5 and 10 s cycles', () => {
    const r = loopLengthCheck([2, 2.5, 5, 10], 10, 60);
    expect(r.clean).toBe(true);
    expect(r.frames).toBe(600);
    expect(r.suggestedFrames).toBe(600);
  });
  it('reports the period that does not fit and the next length that loops', () => {
    const r = loopLengthCheck([2, 2.5, 24], 10, 60);
    expect(r.clean).toBe(false);
    expect(r.periods.map((p) => p.clean)).toEqual([true, true, false]);
    expect(r.periods[2].cycles).toBeCloseTo(10 / 24, 9);
    expect(r.suggestedFrames).toBe(7200); // lcm(120, 150, 1440) frames = 120 s
  });
  it('a clip shorter than one cycle does not loop', () => {
    expect(loopLengthCheck([24], 6, 60).clean).toBe(false);
  });
  it('no suggestion when a period is not a whole number of frames', () => {
    expect(loopLengthCheck([1 / 7], 10, 60).suggestedFrames).toBeNull();
  });
});

describe('loopSeam', () => {
  const sin = (n: number) => (f: number) => [Math.sin((2 * Math.PI * f) / n)];
  it('frame N equals frame 0 for a whole number of cycles', () => {
    const r = loopSeam(sin(60), 60);
    expect(r.clean).toBe(true);
    expect(r.seamError).toBeLessThan(1e-9);
  });
  it('reports the seam when the clip is cut mid-cycle', () => {
    const r = loopSeam(sin(60), 50);
    expect(r.clean).toBe(false);
    expect(r.seamError).toBeGreaterThan(0.5);
    expect(r.jump).toBeGreaterThan(r.typicalStep * 3);
  });
  it('a clip that is not a whole number of cycles of a slower period fails even if the fast one fits', () => {
    expect(loopSeam((f) => [Math.sin((2 * Math.PI * f) / 60), Math.sin((2 * Math.PI * f) / 1440)], 600).clean).toBe(false);
  });
  it('the motion helpers with phase offsets loop cleanly over 10 s at 60 fps', () => {
    const fps = 60;
    const state = (f: number) => {
      const t = f / fps;
      return [0, 1, 2, 3].flatMap((i) => [
        idleDriftAt(t, i, 10, 4), heartbeatAt(t, i, 2, 0.015, 4), microEventAt(t, i, 2.5, 0.3, 4), shimmerLoopState(t, 5, 0.3, phaseOffset(i, 5, 4)).opacity,
      ]);
    };
    expect(loopLengthCheck([10, 2, 2.5, 5], 10, fps).clean).toBe(true);
    expect(loopSeam(state, 10 * fps).clean).toBe(true);
    // the same state cut at 9 s has a seam
    expect(loopSeam(state, 9 * fps).clean).toBe(false);
  });
});
