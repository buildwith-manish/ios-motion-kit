import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {describe, expect, it} from 'vitest';

const REPO = path.resolve(__dirname, '../..');
const CLI = path.join(REPO, 'scripts/export_srt.mjs');

type W = {w: string; start: number; end: number; line?: string};
/** Words of a sentence, 0.3 s each, from `t0`. */
const speak = (text: string, t0 = 0.5): W[] => text.split(' ').map((w, i) => ({w, start: Math.round((t0 + i * 0.3) * 1000) / 1000, end: Math.round((t0 + i * 0.3 + 0.26) * 1000) / 1000}));
const SENTENCE = 'Median rent in Chicago rose to $2,000 a month last year, up 3.5% from the year before. About 12,400 people moved out.';
export const makeRepo = (words: W[] = speak(SENTENCE), extra: Record<string, unknown> = {audio: {duration: 12}}) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'srt-'));
  mkdirSync(path.join(dir, 'scripts'), {recursive: true});
  writeFileSync(path.join(dir, 'scripts/cues.json'), JSON.stringify({version: 2, events: [], lines: [], words, ...extra}));
  return dir;
};
export const cli = (cwd: string, ...args: string[]) => spawnSync('node', [CLI, ...args], {cwd, encoding: 'utf8'});

describe('export_srt: writes the SRT from cues.json', () => {
  it('writes out/video.srt next to the video, prints a one-line summary, exit 0', () => {
    const dir = makeRepo();
    const r = cli(dir);
    expect(r.status, r.stdout + r.stderr).toBe(0);
    const srt = readFileSync(path.join(dir, 'out/video.srt'), 'utf8');
    expect(srt.startsWith('1\n00:00:00,500 --> ')).toBe(true);
    expect(srt.endsWith('\n')).toBe(true);
    expect(srt).toContain('$2,000');
    expect(srt).toContain('3.5%');
    expect(srt).toContain('12,400');
    expect(r.stdout).toMatch(/cues\.json/);
  });
  it('--out, --offset and --vtt', () => {
    const dir = makeRepo();
    const r = cli(dir, '--out', 'build/talk.srt', '--offset', '2.5', '--vtt');
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(readFileSync(path.join(dir, 'build/talk.srt'), 'utf8')).toContain('00:00:03,000 --> ');
    const vtt = readFileSync(path.join(dir, 'build/talk.vtt'), 'utf8');
    expect(vtt.startsWith('WEBVTT\n\n')).toBe(true);
    expect(vtt).toContain('00:00:03.000 --> ');
  });
  it('reads srt.config.json (name, maxChars, offsetSeconds, vtt); command line wins', () => {
    const dir = makeRepo();
    writeFileSync(path.join(dir, 'srt.config.json'), JSON.stringify({name: 'episode-1', maxChars: 30, maxLines: 3, offsetSeconds: 1, vtt: true}));
    let r = cli(dir);
    expect(r.status, r.stdout + r.stderr).toBe(0);
    const srt = readFileSync(path.join(dir, 'out/episode-1.srt'), 'utf8');
    expect(srt).toContain('00:00:01,500 --> ');
    expect(existsSync(path.join(dir, 'out/episode-1.vtt'))).toBe(true);
    for (const line of srt.split('\n')) if (!line.includes('-->')) expect(line.length).toBeLessThanOrEqual(30);
    r = cli(dir, '--offset', '0');
    expect(readFileSync(path.join(dir, 'out/episode-1.srt'), 'utf8')).toContain('00:00:00,500 --> ');
  });
  it('a repo with no config file and defaults only still works; "enabled": false skips', () => {
    const dir = makeRepo();
    expect(cli(dir).status).toBe(0);
    writeFileSync(path.join(dir, 'srt.config.json'), JSON.stringify({enabled: false}));
    const r = cli(dir, '--out', 'out/off.srt');
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/disabled/);
    expect(existsSync(path.join(dir, 'out/off.srt'))).toBe(false);
  });
  it('uses cuesFile / wordsFile from video.config.json and falls back to <wordsFile>.timed.json', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'srt-'));
    mkdirSync(path.join(dir, 'data'), {recursive: true});
    writeFileSync(path.join(dir, 'video.config.json'), JSON.stringify({wordsFile: 'data/vo.json'}));
    writeFileSync(path.join(dir, 'data/vo.timed.json'), JSON.stringify({words: speak(SENTENCE).map((w) => ({text: w.w, start: w.start, end: w.end}))}));
    const r = cli(dir);
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.stdout).toMatch(/vo\.timed\.json/);
  });
});

describe('export_srt: errors exit 1 with a clear message', () => {
  it('missing input', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'srt-'));
    const r = cli(dir);
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/no caption source found/);
    expect(existsSync(path.join(dir, 'out'))).toBe(false);
  });
  it('--if-present skips a missing default source (exit 0) but not a named one', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'srt-'));
    const r = cli(dir, '--if-present');
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/nothing exported/);
    const named = cli(dir, '--if-present', '--input', 'nope.json');
    expect(named.status).toBe(1);
    expect(named.stderr).toMatch(/not found/);
  });
  it('empty file, empty word list, invalid JSON', () => {
    const dir = makeRepo([]);
    let r = cli(dir);
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/no words/);
    writeFileSync(path.join(dir, 'scripts/cues.json'), '');
    r = cli(dir, '--if-present');
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/is empty/);
    writeFileSync(path.join(dir, 'scripts/cues.json'), '{not json');
    r = cli(dir, '--if-present');
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/not valid JSON/);
  });
  it('a word with end before start, or unsorted words', () => {
    let r = cli(makeRepo([{w: 'bad', start: 2, end: 1}]));
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/ends at 1, before it starts at 2/);
    r = cli(makeRepo([{w: 'one', start: 3, end: 3.4}, {w: 'two', start: 1, end: 1.4}]));
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/before the previous word/);
  });
  it('a lone zero-length word makes a cue with end <= start', () => {
    const r = cli(makeRepo([{w: 'oops', start: 2, end: 2}]));
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/end 2 is not after start 2/);
  });
  it('usage errors exit 2', () => {
    const dir = makeRepo();
    expect(cli(dir, '--bogus').status).toBe(2);
    expect(cli(dir, '--offset').status).toBe(2);
    expect(cli(dir, '--offset', 'abc').status).toBe(2);
    writeFileSync(path.join(dir, 'srt.config.json'), JSON.stringify({minCue: 9, maxCue: 2}));
    expect(cli(dir).status).toBe(2);
  });
});
