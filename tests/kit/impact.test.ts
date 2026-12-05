import {describe, expect, it} from 'vitest';
import {impactAt, impactIsEnabled} from '../../src/kit/motion/impact';

describe('impactAt', () => {
  it('is identity before the beat and after its duration', () => {
    expect(impactAt(0.99, 1)).toEqual({scale: 1, x: 0, y: 0});
    expect(impactAt(1.35001, 1)).toEqual({scale: 1, x: 0, y: 0});
  });

  it('hard clamps scale and shake even with extreme options', () => {
    for (let i = 0; i <= 100; i++) {
      const state = impactAt(1 + i / 200, 1, {duration: 0.5, amplitude: 100, scalePct: 8, shakePx: 100});
      expect(Math.abs(state.scale - 1)).toBeLessThanOrEqual(0.015);
      expect(Math.abs(state.x)).toBeLessThanOrEqual(3);
      expect(Math.abs(state.y)).toBeLessThanOrEqual(3);
    }
  });

  it('returns the same value at 24, 30, and 60 fps for the same second', () => {
    const at = 0.05;
    const outputs = [24, 30, 60].map((fps) => impactAt((fps / 2) / fps, at, {seed: 12}));
    expect(outputs[0]).toEqual(outputs[1]);
    expect(outputs[1]).toEqual(outputs[2]);
  });

  it('uses a repeatable seed-derived shake phase', () => {
    const opts = {seed: 91};
    expect(impactAt(1.07, 1, opts)).toEqual(impactAt(1.07, 1, opts));
    expect(impactAt(1.07, 1, opts)).not.toEqual(impactAt(1.07, 1, {seed: 92}));
  });

  it('disables impacts for the calm tier and for an explicit false switch', () => {
    expect(impactIsEnabled(true, 'calm')).toBe(false);
    expect(impactIsEnabled(true, 'normal')).toBe(true);
    expect(impactIsEnabled(false, 'normal')).toBe(false);
  });
});
