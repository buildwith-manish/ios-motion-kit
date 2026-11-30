import {describe, expect, it} from 'vitest';
import {INTRO_ENTER_RESPONSE, INTRO_EXIT_RESPONSE, introBarCollapse, introBarGrow, introExitPose, introPhase, introTilePose, introTimeline, introWordmarkReveal, validateIntroSpec} from '../../src/kit/intro/pure';

describe('introTimeline', () => {
  it('defaults and ordering', () => {
    expect(introTimeline()).toEqual({build: 0, hit: 1.05, reveal: 1.1, hold: 1.55, exitStart: 2.1, end: 2.4});
    for (const duration of [1.2, 1.6, 2, 2.4, 3, 9, 0.1]) for (const hitAt of [0, 0.5, 1.05, 2, 10]) {
      const t = introTimeline({duration, hitAt});
      expect(t.end).toBeGreaterThanOrEqual(1.2);
      expect(t.end).toBeLessThanOrEqual(3);
      expect([t.build, t.hit, t.reveal, t.hold, t.exitStart, t.end]).toEqual([...[t.build, t.hit, t.reveal, t.hold, t.exitStart, t.end]].sort((a, b) => a - b));
    }
  });
  it('clamps hitAt inside the build phase', () => {
    const t = introTimeline({duration: 1.6, hitAt: 1.05});
    expect(t.hit).toBeLessThan(t.exitStart - 0.45);
    expect(introTimeline({hitAt: 0}).hit).toBe(0.2);
  });
  it('is deterministic', () => {
    expect(introTimeline({duration: 2, hitAt: 0.9})).toEqual(introTimeline({duration: 2, hitAt: 0.9}));
  });
});

describe('poses', () => {
  const tl = introTimeline();
  it('exit is faster than enter and lands exactly', () => {
    expect(INTRO_EXIT_RESPONSE).toBeLessThan(INTRO_ENTER_RESPONSE);
    expect(introExitPose(tl.exitStart, tl)).toEqual({opacity: 1, scale: 1, progress: 0});
    expect(introExitPose(tl.end, tl)).toEqual({opacity: 0, scale: 1.03, progress: 1});
  });
  it('exit, reveal and collapse are monotonic', () => {
    let e = 0;
    let r = 0;
    let c = 0;
    for (let i = 0; i <= 480; i++) {
      const t = (i / 480) * tl.end;
      const ex = introExitPose(t, tl).progress;
      const rv = introWordmarkReveal(t, tl);
      const co = introBarCollapse(t, tl);
      expect(ex).toBeGreaterThanOrEqual(e);
      expect(rv).toBeGreaterThanOrEqual(r);
      expect(co).toBeGreaterThanOrEqual(c);
      [e, r, c] = [ex, rv, co];
    }
    expect(introWordmarkReveal(tl.hold, tl)).toBe(1);
    expect(introBarCollapse(tl.hit, tl)).toBe(1);
  });
  it('tile settles and overshoot stays small', () => {
    let max = 0;
    for (let i = 0; i <= 600; i++) max = Math.max(max, introTilePose(i / 200, tl).scale);
    expect(max).toBeLessThan(1.03);
    expect(introTilePose(tl.hit, tl).scale).toBeCloseTo(1, 1);
    expect(introTilePose(0, tl).opacity).toBe(0);
  });
  it('bars stagger by 4 frames', () => {
    expect(introBarGrow(0.2, 0, 60)).toBeGreaterThan(introBarGrow(0.2, 1, 60));
    expect(introBarGrow(0.2, 1, 60)).toBeGreaterThan(introBarGrow(0.2, 2, 60));
    expect(introBarGrow(0, 2, 60)).toBe(0);
  });
  it('phase names', () => {
    expect([0, 1.2, 1.7, 2.2, 3].map((t) => introPhase(t, tl))).toEqual(['build', 'reveal', 'hold', 'exit', 'done']);
  });
});

describe('validateIntroSpec', () => {
  it('lists valid values', () => {
    expect(validateIntroSpec({variant: 'x'})[0]).toContain('tile, bars, wordmark');
    expect(validateIntroSpec({duration: 9})[0]).toMatch(/^intro: intro\.duration:/);
    expect(validateIntroSpec({variant: 'bars', duration: 2, hitAt: 1})).toEqual([]);
  });
});
