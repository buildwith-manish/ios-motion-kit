import {describe, expect, it} from 'vitest';
import {SAMPLE_PACK, assertChannelPack, channelTheme, stingCue, validateChannelPack, type ChannelPack} from '../../src/kit/brand/channelPack';
import {thumbNumberSize} from '../../src/kit/brand/Thumbnail';
import {backdropsOf, parseColor, ratio} from '../../src/kit/tokens/contrast';

const bad = (patch: Partial<ChannelPack> | Record<string, unknown>) => validateChannelPack({...SAMPLE_PACK, ...patch} as ChannelPack);

describe('channelPack validator', () => {
  it('accepts the sample pack', () => expect(validateChannelPack(SAMPLE_PACK)).toEqual([]));
  it('rejects bad id, monogram, colour', () => {
    expect(bad({id: 'Bad Id'})[0]).toMatch(/id/);
    expect(bad({monogram: 'ABCD'})[0]).toMatch(/monogram/);
    expect(bad({palette: {accent: 'red'}})[0]).toMatch(/accent/);
  });
  it('rejects fonts outside docs/fonts.md and unknown look/sting', () => {
    expect(bad({fonts: {display: 'Comic Sans', body: 'Inter'}} as never)[0]).toMatch(/docs\/fonts\.md/);
    expect(bad({look: 'nope'} as never)[0]).toMatch(/preset/);
    expect(bad({stings: {...SAMPLE_PACK.stings, intro: {family: 'nope', variant: 0, gain: 1}}} as never)[0]).toMatch(/intro/);
    expect(bad({stings: {...SAMPLE_PACK.stings, outro: {family: 'pop', variant: 99, gain: 1}}})[0]).toMatch(/variant/);
  });
  it('flags a light-mode accent that is too pale and passes once accentLight is set', () => {
    const pale = {...SAMPLE_PACK, palette: {accent: '#BFFFE0'}};
    expect(validateChannelPack(pale).join()).toMatch(/light: accent/);
    expect(validateChannelPack({...pale, palette: {accent: '#BFFFE0', accentLight: '#00734A'}})).toEqual([]);
  });
  it('assertChannelPack throws a combined message', () => expect(() => assertChannelPack({...SAMPLE_PACK, id: 'X'})).toThrow(/channelPack "X"/));
});

describe('channelTheme', () => {
  for (const mode of ['dark', 'light'] as const) {
    it(`${mode}: derived text colours pass on every backdrop`, () => {
      const t = channelTheme(SAMPLE_PACK, mode);
      for (const b of backdropsOf(t)) expect(ratio(parseColor(t.colors.accentText).rgb, b.rgb)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(parseColor(t.colors.onAccent).rgb, parseColor(t.colors.accent).rgb)).toBeGreaterThanOrEqual(4.5);
    });
  }
  it('applies look, fonts, canvas and is deterministic', () => {
    const t = channelTheme(SAMPLE_PACK, 'dark', {width: 1280, height: 720, fps: 30});
    expect(t.look).toBeDefined();
    expect(t.fonts.display).toContain('Inter');
    expect(t.canvas.width).toBe(1280);
    expect(channelTheme(SAMPLE_PACK, 'light')).toEqual(channelTheme(SAMPLE_PACK, 'light'));
  });
  it('swapping the pack swaps accent only, same structure', () => {
    const o = channelTheme({...SAMPLE_PACK, palette: {accent: '#FF7A00', accentLight: '#A84B00'}}, 'dark');
    expect(o.colors.accent).toBe('#FF7A00');
    expect(o.colors.background).toEqual(channelTheme(SAMPLE_PACK, 'dark').colors.background);
  });
});

describe('helpers', () => {
  it('thumbNumberSize stays in the 120..200 hero range', () => {
    expect(thumbNumberSize('7')).toBe(200);
    expect(thumbNumberSize('$4,820')).toBeLessThanOrEqual(200);
    expect(thumbNumberSize('x'.repeat(15))).toBe(177);expect(thumbNumberSize('x'.repeat(30))).toBe(120);
    for (const s of ['1', '$99', '$4,820', '$123,456']) expect(thumbNumberSize(s)).toBeGreaterThanOrEqual(120);
  });
  it('stingCue returns a copy', () => {
    const c = stingCue(SAMPLE_PACK, 'intro');
    c.gain = 0;
    expect(SAMPLE_PACK.stings.intro.gain).toBe(0.8);
  });
});
