import {describe, expect, it} from 'vitest';
import {DESIGN_FPS, FPS, toReal} from '../../src/kit/shorts/clock';
import {glide, ramp, slam, snap, tween} from '../../src/kit/shorts/motion';
import {C, F, sec, tabular} from '../../src/kit/shorts/theme';
import {AUDIO, VIDEO_FRAMES} from '../../src/kit/shorts/config';
import manifest from '../../src/kit/shorts/manifest.json';
import {
  CHANNEL_HANDLE,
  FB_LINK_TEXT,
  IG_BIO_LINES,
  IG_LINK_ROWS,
  LONG_VIDEO_TITLE,
  SHORT_CTA_FRAMES,
  SHORT_CTA_SECONDS,
  ShortEndCard,
} from '../../src/kit/shorts';

describe('Shorts end card (ported from PayRanked-video3 video-2-shorts)', () => {
  it('keeps the source constants', () => {
    expect(SHORT_CTA_SECONDS).toBe(4);
    expect(SHORT_CTA_FRAMES).toBe(120); // sec(4) on the 30 fps design clock
    expect(sec(4)).toBe(120);
    expect(toReal(SHORT_CTA_FRAMES)).toBe(240); // 4 s at the 60 fps render rate
    expect(DESIGN_FPS).toBe(30);
    expect(FPS).toBe(60);
    expect(typeof ShortEndCard).toBe('function');
  });

  it('carries the real Video 2 length (548.4667 s -> 16454 design frames, label 9:08)', () => {
    expect(Math.round(548.4667 * DESIGN_FPS)).toBe(VIDEO_FRAMES);
    expect(VIDEO_FRAMES).toBe(16454);
    // the card's mmss() label on the thumbnail
    const s = Math.round(VIDEO_FRAMES / 30);
    expect(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`).toBe('9:08');
  });

  it('carries the real copy', () => {
    expect(CHANNEL_HANDLE).toBe('@PayRanked');
    expect(LONG_VIDEO_TITLE).toBe('Your $50K Salary Is Only Worth $43.8K in This US City');
    expect(FB_LINK_TEXT).toBe('youtu.be/g4A4-Y7UF4I');
    expect(IG_BIO_LINES.length).toBeGreaterThan(0);
    expect(IG_BIO_LINES.every((l) => typeof l === 'string' && l.length > 0)).toBe(true);
    expect(IG_LINK_ROWS).toHaveLength(2);
  });

  it('keeps the palette and font stacks of the source theme', () => {
    expect(C.mint).toBe('#3DF0A8');
    expect(C.navy1).toBe('#143A66');
    expect(C.navy3).toBe('#050E1D');
    expect(C.text).toBe('#E8EEF7');
    expect(F.display).toContain('Clash Display');
    expect(F.body.startsWith('Satoshi')).toBe(true);
    expect(tabular.fontVariantNumeric).toBe('tabular-nums');
  });

  it('has every SFX the card cues, with positive durations and peaks', () => {
    const m = manifest as Record<string, {dur: number; peak: number}>;
    const names = ['hit_big', 'whoosh_s', 'pop', 'tap_0', 'tap_1', 'click', 'whoosh_m', 'shimmer', 'swish'];
    for (const n of names) {
      expect(m[n], `missing sfx ${n}`).toBeDefined();
      expect(m[n].dur).toBeGreaterThan(0);
      expect(m[n].peak).toBeGreaterThanOrEqual(0);
    }
    expect(AUDIO.sfx).toBe(true);
    expect(AUDIO.sfxLevel).toBeCloseTo(0.26, 5);
  });
});

describe('Shorts end card motion (ported curves)', () => {
  it('ramp is 0 before, 1 after, identity between', () => {
    expect(ramp(-10, 0, 10)).toBe(0);
    expect(ramp(20, 0, 10)).toBe(1);
    expect(ramp(5, 0, 10)).toBeCloseTo(0.5, 10);
  });

  it('tween runs a move through an ease and holds at the ends', () => {
    expect(tween(0, 10, 10)).toBe(0);
    expect(tween(100, 10, 10)).toBe(1);
    const mid = tween(15, 10, 10); // halfway through a glide
    expect(mid).toBeGreaterThan(0.5); // glide leaves fast
    expect(mid).toBeLessThan(1);
  });

  it('slam overshoots about 12%, snap about 4%, and both settle', () => {
    let slamPeak = 0;
    let snapPeak = 0;
    for (let i = 0; i <= 100; i++) {
      slamPeak = Math.max(slamPeak, slam(i / 100));
      snapPeak = Math.max(snapPeak, snap(i / 100));
    }
    expect(slamPeak).toBeGreaterThan(1.08);
    expect(snapPeak).toBeGreaterThan(1.02);
    expect(snapPeak).toBeLessThan(slamPeak);
    expect(slam(0)).toBe(0);
    expect(slam(1)).toBe(1);
    expect(snap(0)).toBe(0);
    expect(snap(1)).toBe(1);
  });

  it('glide is monotonic with no overshoot', () => {
    let peak = 0;
    let prev = -1;
    for (let i = 0; i <= 100; i++) {
      const v = glide(i / 100);
      expect(v).toBeGreaterThanOrEqual(prev);
      peak = Math.max(peak, v);
      prev = v;
    }
    expect(peak).toBe(1);
  });
});
