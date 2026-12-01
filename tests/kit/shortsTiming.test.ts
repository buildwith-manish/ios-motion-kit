import {describe, expect, it} from 'vitest';
import {
  SHORT_END_CARD_TIMELINE,
  SHORT_END_SECONDS,
  secToFrame,
  shortEndFrames,
  type ShortEndCardTimeline,
  type ShortEndCardVariant,
} from '../../src/kit/shorts/timing';

const VARIANTS: ShortEndCardVariant[] = ['youtube', 'facebook', 'instagram'];
const FPS_LIST = [30, 60];
const EPS = 1e-9;

/** Spec §9: press to result, holds, end state, loop fade. */
const MIN_PRESS_TO_RESULT = 0.1;
const MIN_HOLD = 0.25;
const MIN_FINAL_HOLD = 0.5;
const LOOP_FADE_SECONDS = 0.4;

/** Keys in the order of the timeline table. */
const KEY_ORDER: (keyof ShortEndCardTimeline)[] = [
  'headlineIn',
  'panelIn',
  'row1',
  'row2',
  'touchGlide',
  'hover',
  'press',
  'release',
  'resultStart',
  'morphStart',
  'morphEnd',
  'settle',
  'loopFade',
];

describe('shorts timing: total', () => {
  it('runs 4.0 s', () => {
    expect(SHORT_END_SECONDS).toBe(4);
  });
});

describe.each(VARIANTS)('shorts timing: %s', (variant) => {
  const t = SHORT_END_CARD_TIMELINE[variant];

  it('has every key, inside 0..4 s', () => {
    for (const key of KEY_ORDER) {
      expect(typeof t[key]).toBe('number');
      expect(t[key]).toBeGreaterThanOrEqual(0);
      expect(t[key]).toBeLessThanOrEqual(SHORT_END_SECONDS);
    }
  });

  it('has all keys ascending in table order', () => {
    for (let i = 1; i < KEY_ORDER.length; i++) {
      expect(t[KEY_ORDER[i]]).toBeGreaterThanOrEqual(t[KEY_ORDER[i - 1]]);
    }
    const strict: (keyof ShortEndCardTimeline)[] = [
      'row1', 'row2', 'touchGlide', 'hover', 'press', 'release', 'resultStart', 'loopFade',
    ];
    for (let i = 1; i < strict.length; i++) {
      expect(t[strict[i]]).toBeGreaterThan(t[strict[i - 1]]);
    }
    expect(t.morphEnd).toBeGreaterThan(t.morphStart);
  });

  it('starts the result at least 0.1 s after the press', () => {
    expect(t.resultStart - t.press).toBeGreaterThanOrEqual(MIN_PRESS_TO_RESULT - EPS);
  });

  it('ends the morph before the loop fade starts', () => {
    expect(t.morphEnd).toBeLessThan(t.loopFade);
  });

  it('gives the loop fade the last 0.4 s of the 4.0 s run', () => {
    expect(SHORT_END_SECONDS - t.loopFade).toBeCloseTo(LOOP_FADE_SECONDS, 9);
  });

  it('holds each state at least 0.25 s', () => {
    // Rows are in before the touch arrives.
    expect(t.touchGlide - t.row2).toBeGreaterThanOrEqual(MIN_HOLD - EPS);
    // Sheet is up before the link press (Facebook, Instagram; YouTube has no sheet step).
    if (t.morphStart > t.resultStart) {
      expect(t.morphStart - t.resultStart).toBeGreaterThanOrEqual(MIN_HOLD - EPS);
    }
    // The morph has landed before the loop fade.
    expect(t.loopFade - t.morphEnd).toBeGreaterThanOrEqual(MIN_HOLD - EPS);
  });

  it('holds the final state at least 0.5 s', () => {
    expect(t.loopFade - t.settle).toBeGreaterThanOrEqual(MIN_FINAL_HOLD - EPS);
  });

  it.each(FPS_LIST)('gives identical seconds at %i fps', (fps) => {
    // Keys are seconds; a frame number maps back to them within half a frame.
    for (const key of KEY_ORDER) {
      const frame = secToFrame(t[key], fps);
      expect(Math.abs(frame / fps - t[key])).toBeLessThanOrEqual(0.5 / fps + EPS);
    }
    expect(shortEndFrames(fps) / fps).toBe(SHORT_END_SECONDS);
  });

  it('is the same timeline at 30 and 60 fps', () => {
    for (const key of KEY_ORDER) {
      expect(Math.abs(secToFrame(t[key], 30) / 30 - secToFrame(t[key], 60) / 60)).toBeLessThanOrEqual(
        0.5 / 30 + EPS,
      );
    }
  });
});
