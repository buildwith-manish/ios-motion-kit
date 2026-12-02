import {describe, expect, it} from 'vitest';
// @ts-expect-error plain ESM script without types
import {DEFAULTS, compareCaptionText, compareCueStarts, cuesToSrt, cuesToVtt, formatSrtTime, formatVttTime, layoutCues, parseSubtitles, protectedUnits, validateSubtitles, wordsToCues, wrapLines} from '../../scripts/srt_lib.mjs';

type Cue = {start: number; end: number; text: string};
const lcg = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const VOCAB = ['rent', 'in', 'Chicago', 'rose', 'to', '$2,000', 'a', 'month,', 'up', '3.5%', 'from', 'last', 'year.', 'Median', 'income', 'is', '$43.8K', 'but', '12,400', 'people', 'moved', 'out.', 'Housing', 'costs', 'keep', 'climbing', 'faster', 'than', 'wages', 'across', 'the', 'country,', 'according', 'to', 'the', 'latest', 'census', 'data.'];
const sampleWords = (n: number, seed: number) => {
  const r = lcg(seed);
  let t = 0.4;
  return Array.from({length: n}, (_, i) => {
    t += i > 0 && r() < 0.08 ? 0.8 + r() : r() * 0.12;
    const start = t;
    t += 0.18 + r() * 0.3;
    return {text: VOCAB[Math.floor(r() * VOCAB.length)], start: Math.round(start * 1000) / 1000, end: Math.round(t * 1000) / 1000};
  });
};

describe('timecodes', () => {
  it('formats HH:MM:SS,mmm zero padded with a comma, VTT with a dot', () => {
    expect(formatSrtTime(0)).toBe('00:00:00,000');
    expect(formatSrtTime(3723.456)).toBe('01:02:03,456');
    expect(formatSrtTime(59.9996)).toBe('00:01:00,000');
    expect(formatSrtTime(0.5)).toBe('00:00:00,500');
    expect(formatVttTime(3723.456)).toBe('01:02:03.456');
    expect(formatSrtTime(360000)).toBe('100:00:00,000');
  });
  it('rejects negative and non-finite times', () => {
    expect(() => formatSrtTime(-1)).toThrow();
    expect(() => formatSrtTime(Number.NaN)).toThrow();
  });
});

describe('cuesToSrt basics', () => {
  it('numbers from 1, uses --> with comma times, ends with one newline, blank line between cues', () => {
    const srt = cuesToSrt([{start: 0.5, end: 2.5, text: 'Hello there.'}, {start: 3, end: 5, text: 'Second cue.'}]);
    expect(srt).toBe('1\n00:00:00,500 --> 00:00:02,500\nHello there.\n\n2\n00:00:03,000 --> 00:00:05,000\nSecond cue.\n');
    expect(srt.endsWith('\n')).toBe(true);
    expect(srt.endsWith('\n\n')).toBe(false);
  });
  it('returns an empty string for no cues and drops cues with no text', () => {
    expect(cuesToSrt([])).toBe('');
    expect(cuesToSrt([{start: 0, end: 2, text: '   '}])).toBe('');
  });
  it('throws when a cue has end <= start or a negative time', () => {
    expect(() => cuesToSrt([{start: 2, end: 2, text: 'x'}])).toThrow(/end 2 is not after start 2/);
    expect(() => cuesToSrt([{start: 3, end: 2, text: 'x'}])).toThrow(/cue 1/);
    expect(() => cuesToSrt([{start: -1, end: 2, text: 'x'}])).toThrow();
  });
  it('sorts cues by start', () => {
    const srt = cuesToSrt([{start: 4, end: 6, text: 'later'}, {start: 0, end: 2, text: 'earlier'}]);
    expect(srt.indexOf('earlier')).toBeLessThan(srt.indexOf('later'));
  });
  it('offsetSeconds shifts every cue; a shift below zero throws', () => {
    const srt = cuesToSrt([{start: 0.5, end: 2.5, text: 'Hi there.'}], {offsetSeconds: 3});
    expect(srt).toContain('00:00:03,500 --> 00:00:05,500');
    expect(() => cuesToSrt([{start: 0.5, end: 2.5, text: 'Hi'}], {offsetSeconds: -1})).toThrow(/negative/);
  });
});

describe('line breaking', () => {
  it('keeps short text on one line and balances two lines at word boundaries', () => {
    expect(wrapLines('Short line')).toEqual(['Short line']);
    const text = 'The median rent in Chicago rose to two thousand dollars a month last year';
    const lines = wrapLines(text) as string[];
    expect(lines).toHaveLength(2);
    expect(lines.join(' ')).toBe(text);
    for (const l of lines) expect(l.length).toBeLessThanOrEqual(42);
    expect(Math.abs(lines[0].length - lines[1].length)).toBeLessThan(15);
  });
  it('returns null when the text needs more than maxLines', () => {
    expect(wrapLines('word '.repeat(40).trim(), {maxChars: 42, maxLines: 2})).toBeNull();
  });
  it('never splits a number or currency amount, even written with a space', () => {
    expect(protectedUnits('rose to $ 43 from 3.5 % and 43.8 billion')).toEqual(['rose', 'to', '$ 43', 'from', '3.5 %', 'and', '43.8 billion']);
    const texts = [
      'Median household income in the whole county was reported as $43.8K last year',
      'Roughly 12,400 residents left the metro area during the survey window of 2025',
      'Rents went up by exactly 3.5% in only one year across all listed cities here',
      'The total bill reached $ 43 million according to the city budget office report',
    ];
    for (const text of texts) {
      for (const maxChars of [30, 36, 42, 50]) {
        const lines = wrapLines(text, {maxChars, maxLines: 3}) as string[] | null;
        if (!lines) continue;
        for (const unit of protectedUnits(text)) if (/\d/.test(unit)) expect(lines.some((l) => l.includes(unit))).toBe(true);
      }
    }
  });
});

describe('cue limits', () => {
  it('splits a cue that does not fit in 2 lines of 42 characters, text unchanged, no cue over the limits', () => {
    const text = 'Housing costs keep climbing faster than wages across the whole country, according to the latest census data, which shows that renters in every region are now spending a larger share of income.';
    const list = layoutCues([{start: 0, end: 9, text}]);
    expect(list.length).toBeGreaterThan(1);
    expect(list.map((c: {text: string}) => c.text).join(' ')).toBe(text);
    for (const c of list) { expect(c.lines.length).toBeLessThanOrEqual(2); for (const l of c.lines) expect(l.length).toBeLessThanOrEqual(42); }
  });
  it('splits a cue longer than maxCue (6 s)', () => {
    const list = layoutCues([{start: 0, end: 14, text: 'Words that go on and on and on while the voice keeps talking for a very long time without any pause at all.'}]);
    expect(list.length).toBeGreaterThanOrEqual(3);
    for (const c of list) expect(c.endMs - c.startMs).toBeLessThanOrEqual(6000 + 1);
    expect(list[0].startMs).toBe(0);
    expect(list[list.length - 1].endMs).toBe(14000);
  });
  it('extends a short cue to 1.0 s when there is silence after it, but never into the next cue', () => {
    const a = layoutCues([{start: 1, end: 1.4, text: 'Quick.'}, {start: 5, end: 7, text: 'Later cue here.'}]);
    expect(a[0].endMs - a[0].startMs).toBe(1000);
    const b = layoutCues([{start: 1, end: 1.4, text: 'Quick.'}, {start: 3, end: 3.4, text: 'Also quick.'}], {mergeGap: 0});
    expect(b[0].endMs).toBeLessThanOrEqual(b[1].startMs);
    expect(b[1].endMs - b[1].startMs).toBe(1000);
  });
  it('merges two short neighbours when they still fit', () => {
    const list = layoutCues([{start: 1, end: 1.4, text: 'Hello'}, {start: 1.5, end: 1.9, text: 'world.'}]);
    expect(list).toHaveLength(1);
    expect(list[0].text).toBe('Hello world.');
  });
  it('trims overlapping input so cues never overlap', () => {
    const list = layoutCues([{start: 0, end: 4, text: 'First cue text.'}, {start: 2, end: 6, text: 'Second cue text.'}, {start: 2, end: 8, text: 'Same start.'}]);
    for (let i = 1; i < list.length; i++) expect(list[i].startMs).toBeGreaterThanOrEqual(list[i - 1].endMs);
    for (const c of list) expect(c.endMs).toBeGreaterThan(c.startMs);
  });
  it('maxEnd stops the extension of a short last cue; a cue that already ends later is left for the validator', () => {
    expect(layoutCues([{start: 9.8, end: 9.9, text: 'End.'}], {maxEnd: 10})[0].endMs).toBe(10000);
    expect(layoutCues([{start: 9, end: 12, text: 'Long end.'}], {maxEnd: 10})[0].endMs).toBe(12000);
  });
  it('options override the defaults', () => {
    const lines = layoutCues([{start: 0, end: 3, text: 'one two three four five six seven eight'}], {maxChars: 20, maxLines: 2})[0].lines;
    for (const l of lines) expect(l.length).toBeLessThanOrEqual(20);
    expect(DEFAULTS.maxChars).toBe(42);
    expect(DEFAULTS.maxLines).toBe(2);
    expect(DEFAULTS.minCue).toBe(1);
    expect(DEFAULTS.maxCue).toBe(6);
  });
});

describe('WebVTT', () => {
  it('has the header, dot timecodes and escapes & < >', () => {
    const vtt = cuesToVtt([{start: 0.5, end: 2.5, text: 'Tom & Jerry <3'}]);
    expect(vtt).toBe('WEBVTT\n\n1\n00:00:00.500 --> 00:00:02.500\nTom &amp; Jerry &lt;3\n');
    const {cues, problems} = parseSubtitles(vtt, 'vtt');
    expect(problems).toEqual([]);
    expect(cues[0].lines).toEqual(['Tom & Jerry <3']);
  });
});

describe('validateSubtitles', () => {
  const ok = cuesToSrt([{start: 0.5, end: 2.5, text: 'Hello there.'}, {start: 3, end: 5, text: 'Second cue.'}]);
  it('passes a generated file and reports the summary numbers', () => {
    const r = validateSubtitles(ok, {duration: 10});
    expect(r.errors).toEqual([]);
    expect(r.stats.cues).toBe(2);
    expect(r.stats.shortest.seconds).toBe(2);
    expect(r.stats.maxCps.cps).toBeCloseTo(12 / 2, 5);
  });
  it('catches numbering, overlap, empty cue, long line, too many lines, end after the video, missing newline, bad timecode', () => {
    const bad = (s: string, o = {}) => validateSubtitles(s, o).errors.join('\n');
    expect(bad('2\n00:00:00,000 --> 00:00:01,000\nx\n')).toMatch(/numbered "2", expected 1/);
    expect(bad('1\n00:00:00,000 --> 00:00:02,000\nx\n\n2\n00:00:01,000 --> 00:00:03,000\ny\n')).toMatch(/overlap/);
    expect(bad('1\n00:00:00,000 --> 00:00:02,000\n\n')).toMatch(/cue 1: empty/);
    expect(bad(`1\n00:00:00,000 --> 00:00:02,000\n${'a'.repeat(43)}\n`)).toMatch(/43 characters, at most 42/);
    expect(bad('1\n00:00:00,000 --> 00:00:02,000\na\nb\nc\n')).toMatch(/3 lines/);
    expect(bad(ok, {duration: 4})).toMatch(/after the video/);
    expect(bad(ok.trimEnd())).toMatch(/newline/);
    expect(bad('1\n00:00:00.000 --> 00:00:02,000\nx\n')).toMatch(/malformed timecode/);
    expect(bad('1\n00:00:02,000 --> 00:00:01,000\nx\n')).toMatch(/not after start/);
  });
  it('warns, without failing, on short cues, long cues and more than 20 characters per second', () => {
    const r = validateSubtitles('1\n00:00:00,000 --> 00:00:00,500\nx\n\n2\n00:00:01,000 --> 00:00:03,000\n' + 'a'.repeat(41) + '\n');
    expect(r.errors).toEqual([]);
    expect(r.warnings.join('\n')).toMatch(/shorter than the 1 s minimum/);
    expect(r.warnings.join('\n')).toMatch(/characters per second/);
  });
});

describe('caption text comparison', () => {
  const words = [{text: 'Rent', start: 0.5, end: 0.8}, {text: 'rose', start: 0.8, end: 1.1}, {text: '3.5%.', start: 1.1, end: 1.6}];
  it('is equal word for word, ignoring line breaks and cue boundaries', () => {
    const srt = cuesToSrt(wordsToCues(words));
    expect(compareCaptionText(srt, words).equal).toBe(true);
    expect(compareCaptionText('1\n00:00:00,500 --> 00:00:02,000\nRent\nrose 3.5%.\n', words).equal).toBe(true);
  });
  it('reports the first difference when the text changed after the captions were made', () => {
    const r = compareCaptionText('1\n00:00:00,500 --> 00:00:02,000\nRent rose 4.5%.\n', words);
    expect(r.equal).toBe(false);
    expect(r.firstDifference).toMatchObject({position: 3, expected: '3.5%.', actual: '4.5%.'});
    const missing = compareCaptionText('1\n00:00:00,500 --> 00:00:02,000\nRent rose\n', words);
    expect(missing.firstDifference).toMatchObject({position: 3, expected: '3.5%.', actual: null});
    expect(missing.expectedCount).toBe(3);
    expect(missing.actualCount).toBe(2);
  });
});

describe('compareCueStarts', () => {
  const words = [{text: 'Rent', start: 0.5, end: 0.8}, {text: 'rose', start: 0.8, end: 1.1}, {text: 'a', start: 3, end: 3.2}, {text: 'lot.', start: 3.2, end: 3.6}];
  it('cue starts equal the first word start plus the offset', () => {
    const srt = cuesToSrt(wordsToCues(words), {offsetSeconds: 1.25});
    expect(compareCueStarts(srt, words, {offsetSeconds: 1.25})).toMatchObject({checked: 2, mismatches: []});
  });
  it('flags a cue that starts at a different time than its first word', () => {
    const srt = cuesToSrt(wordsToCues(words));
    const r = compareCueStarts(srt, words, {offsetSeconds: 1});
    expect(r.mismatches).toHaveLength(2);
    expect(r.mismatches[0]).toMatchObject({cue: 1, expectedMs: 1500, actualMs: 500});
  });
});

describe('wordsToCues', () => {
  it('breaks after a long pause and after a sentence end (4+ words), words unchanged', () => {
    const w = (text: string, start: number) => ({text, start, end: start + 0.3});
    const words = [w('One', 0), w('two', 0.3), w('three', 0.6), w('four.', 0.9), w('Five', 1.2), w('six', 1.5), w('seven', 3.5)];
    const cues = wordsToCues(words) as Cue[];
    expect(cues.map((c) => c.text)).toEqual(['One two three four.', 'Five six', 'seven']);
    expect(cues[0]).toMatchObject({start: 0, end: 1.2});
  });
  it('on overflow cuts after the last clause end instead of in mid-phrase', () => {
    const text = 'Median rent in Chicago rose to $2,000 a month last year, up 3.5% from the year before. About 12,400 people moved out.';
    const words = text.split(' ').map((t, i) => ({text: t, start: 0.5 + i * 0.3, end: 0.76 + i * 0.3}));
    const cues = wordsToCues(words) as Cue[];
    expect(cues[0].text).toBe('Median rent in Chicago rose to $2,000 a month last year,');
    expect(cues.map((c) => c.text).join(' ')).toBe(text);
  });
  it('rejects a word that ends before it starts', () => {
    expect(() => wordsToCues([{text: 'bad', start: 2, end: 1}])).toThrow(/before start/);
  });
});

describe('end to end on generated word data (several seeds)', () => {
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    it(`seed ${seed}: valid file, no errors, text equal word for word, limits kept`, () => {
      const words = sampleWords(260, seed);
      const last = words[words.length - 1].end;
      const srt = cuesToSrt(wordsToCues(words), {maxEnd: last + 1});
      const r = validateSubtitles(srt, {duration: last + 1});
      expect(r.errors, r.errors.join('\n')).toEqual([]);
      expect(compareCaptionText(srt, words).equal).toBe(true);
      const {cues} = parseSubtitles(srt);
      for (const c of cues) { expect(c.lines.length).toBeLessThanOrEqual(2); for (const l of c.lines) expect(l.length).toBeLessThanOrEqual(42); }
      for (let i = 1; i < cues.length; i++) expect(cues[i].startMs).toBeGreaterThanOrEqual(cues[i - 1].endMs);
    });
  }
});
