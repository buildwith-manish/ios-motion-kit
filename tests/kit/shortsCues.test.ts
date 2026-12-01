import {describe, expect, it} from 'vitest';
import {
  END_CARD_CUE_LIMITS,
  endCardCues,
  endCardResolvedCues,
} from '../../src/kit/shorts/cues';
import {SHORT_END_SECONDS, secToFrame, type ShortEndCardVariant} from '../../src/kit/shorts/timing';

const VARIANTS: ShortEndCardVariant[] = ['youtube', 'facebook', 'instagram'];
const FPS_LIST = [30, 60];

describe.each(VARIANTS)('shorts end-card cues: %s', (variant) => {
  it('has cues, every time inside 0..4 s', () => {
    const cues = endCardCues(variant);
    expect(cues.length).toBeGreaterThan(0);
    for (const c of cues) {
      expect(c.at).toBeGreaterThanOrEqual(0);
      expect(c.at).toBeLessThanOrEqual(SHORT_END_SECONDS);
    }
  });

  it('is sorted by time', () => {
    const times = endCardCues(variant).map((c) => c.at);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it('keeps every cue after resolving (none dropped by the limits)', () => {
    const {cues, dropped} = endCardResolvedCues(variant);
    expect(dropped).toEqual([]);
    expect(cues).toHaveLength(endCardCues(variant).length);
  });

  it('plays no identical file within 120 ms', () => {
    const {cues} = endCardResolvedCues(variant);
    for (let i = 0; i < cues.length; i++) {
      for (let j = i + 1; j < cues.length; j++) {
        if (cues[i].file === cues[j].file) {
          expect(Math.abs(cues[i].at - cues[j].at)).toBeGreaterThanOrEqual(
            END_CARD_CUE_LIMITS.minRepeatSeconds,
          );
        }
      }
    }
  });

  it('never has more than 3 files sounding at once', () => {
    const {cues} = endCardResolvedCues(variant);
    for (const c of cues) {
      const overlapping = cues.filter((o) => o.at <= c.at && o.end > c.at).length;
      expect(overlapping).toBeLessThanOrEqual(END_CARD_CUE_LIMITS.maxSimultaneous);
    }
  });

  it('gives identical seconds at 30 and 60 fps', () => {
    const baseline = endCardCues(variant).map((c) => [c.name, c.at]);
    for (const fps of FPS_LIST) {
      // Cues are seconds: nothing depends on fps, so the list is the same.
      expect(endCardCues(variant).map((c) => [c.name, c.at])).toEqual(baseline);
      // Frames round-trip to the same seconds within half a frame.
      for (const c of endCardCues(variant)) {
        expect(Math.abs(secToFrame(c.at, fps) / fps - c.at)).toBeLessThanOrEqual(0.5 / fps + 1e-9);
      }
    }
  });

  it('returns [] when muteAudio is set', () => {
    expect(endCardCues(variant, {muteAudio: true})).toEqual([]);
    expect(endCardResolvedCues(variant, {muteAudio: true}).cues).toEqual([]);
  });

  it('returns cues when muteAudio is false or absent', () => {
    expect(endCardCues(variant, {muteAudio: false}).length).toBeGreaterThan(0);
    expect(endCardCues(variant, {}).length).toBeGreaterThan(0);
  });
});
