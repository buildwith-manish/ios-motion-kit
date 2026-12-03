import {describe, expect, it} from 'vitest';
import {HOST_SEGMENTS, HOST_TOTAL_SECONDS, hostState, hostTimeline, validateBeats} from '../../src/kit/host/timing';
import type {HostBeat} from '../../src/kit/host/config';

const beat: HostBeat = {at: 3, to: 'stunned'};

describe('host timing table', () => {
  it('holds exactly at 30 and 60 fps (seconds are fps-independent)', () => {
    const tl = hostTimeline(beat);
    const rel = (s: number) => s - (beat.at - 0.5);
    expect(rel(tl.entryEnd)).toBeCloseTo(0.35, 9);
    expect(rel(tl.dissolveStart)).toBeCloseTo(0.5, 9);
    expect(rel(tl.dissolveEnd)).toBeCloseTo(0.6, 9);
    expect(rel(tl.pushEnd)).toBeCloseTo(1.3, 9);
    expect(rel(tl.exitStart)).toBeCloseTo(1.3, 9);
    expect(rel(tl.exitEnd)).toBeCloseTo(1.55, 9);
    // every 30 fps frame time is also a 60 fps frame time and gives the identical state
    for (let f = 0; f < 30 * 6; f++) {
      const a = hostState(beat, f / 30, 30);
      const b = hostState(beat, (2 * f) / 60, 60);
      expect(a).toEqual(b);
    }
    // boundaries that land on whole frames at both rates
    for (const fps of [30, 60]) {
      const frame = (sec: number) => Math.round(sec * fps);
      expect(hostState(beat, frame(tl.dissolveStart) / fps, fps).dissolve).toBe(0);
      expect(hostState(beat, frame(tl.dissolveEnd) / fps, fps).dissolve).toBe(1);
    }
  });

  it('dissolve runs 0.50-0.60 and is 0 before and 1 after', () => {
    const t0 = beat.at - 0.5;
    expect(hostState(beat, t0 + 0.49, 60).dissolve).toBe(0);
    expect(hostState(beat, t0 + 0.5, 60).dissolve).toBe(0);
    expect(hostState(beat, t0 + 0.55, 60).dissolve).toBeGreaterThan(0);
    expect(hostState(beat, t0 + 0.55, 60).dissolve).toBeLessThan(1);
    expect(hostState(beat, t0 + 0.6, 60).dissolve).toBe(1);
    expect(hostState(beat, t0 + 0.61, 60).dissolve).toBe(1);
  });

  it('exit ends at 1.55 and the host is hidden after it', () => {
    const t0 = beat.at - 0.5;
    expect(HOST_SEGMENTS.exitEnd).toBe(1.55);
    expect(HOST_TOTAL_SECONDS).toBe(1.55);
    expect(hostState(beat, t0 + 1.3, 60).exit).toBe(0);
    expect(hostState(beat, t0 + 1.55, 60).exit).toBe(1);
    expect(hostState(beat, t0 + 1.54, 60).visible).toBe(true);
    expect(hostState(beat, t0 + 1.55, 60).visible).toBe(false);
    expect(hostState(beat, t0 - 0.01, 60).visible).toBe(false);
  });

  it('every segment time (the points sound cues derive from) lies inside 0..1.55 of the beat', () => {
    const tl = hostTimeline(beat);
    const t0 = beat.at - 0.5;
    for (const v of Object.values(tl)) {
      expect(v - t0).toBeGreaterThanOrEqual(-1e-9);
      expect(v - t0).toBeLessThanOrEqual(1.55 + 1e-9);
    }
  });

  it('throws a clear error for overlapping beats and accepts exactly 1.55 s apart', () => {
    expect(() => validateBeats([{at: 2}, {at: 3.5}])).toThrow(/overlap/);
    expect(() => validateBeats([{at: 5}, {at: 4}])).toThrow(/at least 1.55s/);
    expect(() => validateBeats([{at: 2}, {at: 3.55}])).not.toThrow();
    expect(() => validateBeats([{at: 2}, {at: 5.5}, {at: 9}])).not.toThrow();
  });

  it('intensity never changes timing', () => {
    const lo: HostBeat = {...beat, intensity: 0.2};
    const hi: HostBeat = {...beat, intensity: 1};
    expect(hostTimeline(lo)).toEqual(hostTimeline(hi));
    for (let f = 0; f <= 120; f++) {
      const t = beat.at - 0.6 + f / 60;
      const a = hostState(lo, t, 60);
      const b = hostState(hi, t, 60);
      expect(a.visible).toBe(b.visible);
      expect(a.entryProgress).toBe(b.entryProgress);
      expect(a.dissolve).toBe(b.dissolve);
      expect(a.push).toBe(b.push);
      expect(a.exit).toBe(b.exit);
    }
    expect(Math.abs(hostState(lo, beat.at - 0.5, 60).y)).toBeLessThan(Math.abs(hostState(hi, beat.at - 0.5, 60).y));
  });
});
