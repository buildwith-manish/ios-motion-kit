import {describe, expect, it} from 'vitest';
import {hostChangeFrame, hostExpressionAmount, hostState, hostTimeline, HOST_TOTAL_SECONDS} from '../../src/kit/host/timing';
import {hostCues} from '../../src/kit/host/cues';
import {resolveCues} from '../../src/kit/audio/cues';
import type {HostBeat} from '../../src/kit/host/config';

const FPS = 60;
const beat: HostBeat = {at: 3, to: 'stunned'};
const t0 = beat.at - 0.5;
/** 60 fps sample times covering the whole beat plus a little margin either side. */
const samples = Array.from({length: Math.round((HOST_TOTAL_SECONDS + 0.2) * FPS)}, (_, i) => t0 - 0.1 + i / FPS);

describe('host motion (sampled at 60 fps)', () => {
  it('entry scale overshoot is at most 4%', () => {
    const tl = hostTimeline(beat);
    for (const t of samples.filter((s) => s <= tl.dissolveStart)) {
      const st = hostState(beat, t, FPS);
      expect(st.scale).toBeLessThanOrEqual(1.04);
      expect(st.entryProgress).toBeLessThanOrEqual(1.04);
    }
    const peak = Math.max(...samples.map((t) => hostState(beat, t, FPS).entryProgress));
    expect(peak).toBeGreaterThan(0.99);
  });

  it('dissolve opacity is monotonic non-decreasing and reaches 1', () => {
    let prev = -Infinity;
    for (const t of samples) {
      const d = hostState(beat, t, FPS).dissolve;
      expect(d).toBeGreaterThanOrEqual(prev);
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThanOrEqual(1);
      prev = d;
    }
    expect(prev).toBe(1);
  });

  it('has no velocity jump at the entry-to-hold hand-off (t = 0.35)', () => {
    const dt = 1 / FPS;
    const at = t0 + 0.35;
    for (const key of ['y', 'scale', 'tilt'] as const) {
      const f = (t: number) => hostState(beat, t, FPS)[key];
      const before = (f(at) - f(at - dt)) / dt;
      const after = (f(at + dt) - f(at)) / dt;
      // tolerance is 2% of the property's own peak entry velocity (the measured jump is about 0.8%)
      const peak = Math.max(...Array.from({length: 21}, (_, i) => Math.abs(f(t0 + (i + 1) / FPS) - f(t0 + i / FPS)) * FPS));
      expect(Math.abs(after - before)).toBeLessThan(0.02 * peak);
    }
  });

  it('exit is faster than the entry', () => {
    const tl = hostTimeline(beat);
    expect(tl.exitEnd - tl.exitStart).toBeLessThan(tl.entryEnd - tl.entryStart);
  });

  it('sound cues resolve with no drops and stay inside each beat window', () => {
    const beats: HostBeat[] = [{at: 3, to: 'stunned'}, {at: 5.5, to: 'stunned', side: 'left', intensity: 0.5}];
    const cues = hostCues(beats);
    expect(cues).toHaveLength(8);
    for (const c of cues) {
      const inBeat = beats.some((b) => c.at >= b.at - 0.5 - 1e-9 && c.at <= b.at - 0.5 + HOST_TOTAL_SECONDS + 1e-9);
      expect(inBeat).toBe(true);
    }
    const res = resolveCues(cues);
    expect(res.dropped).toEqual([]);
    expect(res.cues).toHaveLength(8);
  });

  it('cues reject overlapping beats', () => {
    expect(() => hostCues([{at: 3, to: 'stunned'}, {at: 4, to: 'stunned'}])).toThrow(/overlap/);
  });
});

describe('expression change moment (pure, fps-parametric)', () => {
  const FPS_LIST = [24, 30, 60];
  const flips = (b: HostBeat, fps: number, change: 'cut' | 'dissolve') => {
    const tl = hostTimeline(b);
    const first = Math.floor(tl.entryStart * fps);
    const last = Math.ceil(tl.exitEnd * fps);
    const out: number[] = [];
    for (let f = first; f <= last; f++) out.push(hostExpressionAmount(b, f / fps, fps, change));
    return {first, out};
  };

  it('cut swaps on exactly one frame, the change frame, at 24, 30 and 60 fps', () => {
    for (const fps of FPS_LIST) {
      const {first, out} = flips(beat, fps, 'cut');
      expect(out.every((v) => v === 0 || v === 1)).toBe(true);
      const idx = out.indexOf(1);
      expect(out.slice(0, idx).every((v) => v === 0)).toBe(true);
      expect(out.slice(idx).every((v) => v === 1)).toBe(true);
      expect(first + idx).toBe(hostChangeFrame(beat, fps));
    }
  });

  it('the change happens at the same time (the beat) at 24, 30 and 60 fps', () => {
    for (const fps of FPS_LIST) expect(hostChangeFrame(beat, fps) / fps).toBeCloseTo(beat.at, 9);
    // off-grid beat: within half a frame of the beat at every fps
    const odd: HostBeat = {at: 2.613, to: 'stunned'};
    for (const fps of FPS_LIST) expect(Math.abs(hostChangeFrame(odd, fps) / fps - odd.at)).toBeLessThanOrEqual(0.5 / fps + 1e-9);
  });

  it('the quiet impact cue lands on the change frame (CueTrack rounding) at 24, 30 and 60 fps', () => {
    for (const b of [beat, {at: 2.613, to: 'stunned'} as HostBeat]) {
      const impact = hostCues([b]).find((c) => c.name === 'impact-soft');
      expect(impact).toBeDefined();
      for (const fps of FPS_LIST) expect(Math.round(impact!.at * fps)).toBe(hostChangeFrame(b, fps));
    }
  });

  it('dissolve is a ~0.1 s crossfade starting on the change frame, at 24, 30 and 60 fps', () => {
    const tl = hostTimeline(beat);
    expect(tl.dissolveEnd - tl.dissolveStart).toBeCloseTo(0.1, 9);
    for (const fps of FPS_LIST) {
      const cf = hostChangeFrame(beat, fps);
      expect(hostExpressionAmount(beat, (cf - 1) / fps, fps, 'dissolve')).toBe(0);
      expect(hostExpressionAmount(beat, Math.ceil(tl.dissolveEnd * fps) / fps, fps, 'dissolve')).toBe(1);
    }
  });
});
