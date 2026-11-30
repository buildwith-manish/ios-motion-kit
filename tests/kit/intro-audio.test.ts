import {describe, expect, it} from 'vitest';
import {SFX_FAMILIES} from '../../src/kit/audio/families';
import {introSoundCues} from '../../src/kit/intro/audio';
import {introTimeline} from '../../src/kit/intro/pure';

describe('introSoundCues', () => {
  it('none returns no cues', () => expect(introSoundCues({audio: 'none'})).toEqual([]));
  it('tile: land + hit, sorted, families exist', () => {
    const c = introSoundCues({variant: 'tile'});
    expect(c.map((x) => x.name)).toEqual(['pop', 'impact-soft']);
    for (const x of c) expect(SFX_FAMILIES).toContain(x.name);
    expect(c[1].at).toBe(introTimeline().hit);
  });
  it('bars adds three ticks 4 frames apart', () => {
    const t = introSoundCues({variant: 'bars', fps: 60}).filter((x) => x.name === 'tick');
    expect(t).toHaveLength(3);
    expect(t[1].at - t[0].at).toBeCloseTo(4 / 60);
  });
  it('pack sting lands on the hit with a 1-based variant', () => {
    const c = introSoundCues({sting: {family: 'brand-chime', variant: 0, gain: 0.8}, duration: 1.6, hitAt: 0.6});
    const s = c.find((x) => x.name === 'brand-chime')!;
    expect(s.at).toBe(0.6);
    expect(s.variant).toBe(1);
    expect(s.gain).toBe(0.8);
  });
  it('is deterministic', () => expect(introSoundCues({variant: 'bars'})).toEqual(introSoundCues({variant: 'bars'})));
});
