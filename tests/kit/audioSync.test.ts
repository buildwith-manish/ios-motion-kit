import {beforeAll, describe, expect, it} from 'vitest';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {eventCues} from '../../src/kit/audio/eventSfx';
import {AUDIO_SYNC_SAMPLE} from '../../src/kit/demo/audioSyncSample';
import {eventFrame, snapToBeat} from '../../src/kit/timing/beats';
import {beatGridFromCues, wordsFromCues} from '../../src/kit/timing/cuesJson';

type Check = (d: unknown, o?: {audioDuration?: number}) => {errors: string[]; warnings: string[]};
type Imp = (d: unknown, o: {fps: number}) => {words: Record<string, [string, number][]>; timed: {text: string; start: number; end: number}[]; events: {frame: number}[]; beats: unknown};
const libPath = '../../scripts/pipeline/cues_lib.mjs';
let checkCues: Check = () => {
  throw new Error('not loaded');
};
let importCues: Imp = () => {
  throw new Error('not loaded');
};
beforeAll(async () => {
  const m = (await import(/* @vite-ignore */ libPath)) as {checkCues: Check; importCues: Imp};
  checkCues = m.checkCues;
  importCues = m.importCues;
});
const clone = () => JSON.parse(JSON.stringify(AUDIO_SYNC_SAMPLE)) as typeof AUDIO_SYNC_SAMPLE;

describe('snapToBeat', () => {
  const grid = [0, 0.5, 1, 1.5];
  it('snaps within maxShift and leaves farther times alone', () => {
    expect(snapToBeat(1.02, grid, {maxShift: 0.05})).toBe(1);
    expect(snapToBeat(0.8, grid, {maxShift: 0.05})).toBe(0.8);
    expect(snapToBeat(0.74, grid)).toBe(0.5);
  });
  it('ties go to the earlier beat; strength blends; edges work', () => {
    expect(snapToBeat(0.75, grid)).toBe(0.5);
    expect(snapToBeat(1.1, grid, {strength: 0.5})).toBeCloseTo(1.05, 10);
    expect(snapToBeat(1.1, grid, {strength: 0})).toBe(1.1);
    expect(snapToBeat(-3, grid)).toBe(0);
    expect(snapToBeat(9, grid)).toBe(1.5);
  });
  it('empty grid returns t and results are deterministic', () => {
    expect(snapToBeat(1.234, [])).toBe(1.234);
    expect(snapToBeat(1.02, grid, {maxShift: 0.05})).toBe(snapToBeat(1.02, grid, {maxShift: 0.05}));
  });
});

describe('eventFrame', () => {
  it('is fps independent and stable on exact halves', () => {
    expect(eventFrame(1.5, 60)).toBe(90);
    expect(eventFrame(1.5, 30)).toBe(45);
    expect(eventFrame(0.5, 30)).toBe(15);
    expect(eventFrame(0.025, 60)).toBe(2);
    expect(() => eventFrame(1, 0)).toThrow();
  });
});

describe('eventCues', () => {
  const ev = [
    {id: 'a', t: 1, kind: 'scene' as const},
    {id: 'b', t: 2, kind: 'land' as const},
  ];
  it('maps kinds to sounds with a 2 frame lead and per-kind gain', () => {
    const {cues} = eventCues(ev, {fps: 60});
    expect(cues.map((c) => c.name)).toEqual(['whoosh-soft', 'impact-soft']);
    expect(cues[0].at).toBeCloseTo(58 / 60, 10);
    expect(cues[1].at).toBeCloseTo(118 / 60, 10);
    expect(cues[0].gain).toBe(0.6);
    expect(eventCues(ev, {fps: 60, leadFrames: 0, rules: {land: {gain: 0.3}}}).cues[1].gain).toBe(0.3);
  });
  it('drops sounds closer than minSpacing, keeping the earlier, and never goes below 0', () => {
    const r = eventCues([{id: 'x', t: 0.01, kind: 'land'}, {id: 'y', t: 0.1, kind: 'scene'}, {id: 'z', t: 0.5, kind: 'scene'}], {fps: 60});
    expect(r.cues).toHaveLength(2);
    expect(r.cues[0].at).toBe(0);
    expect(r.dropped.map((d) => [d.id, d.reason])).toEqual([['y', 'spacing']]);
  });
  it('is deterministic, order independent, and snaps to a grid', () => {
    const a = eventCues(ev, {fps: 30});
    expect(eventCues([...ev].reverse(), {fps: 30})).toEqual(a);
    expect(eventCues([{id: 's', t: 1.03, kind: 'land'}], {fps: 60, leadFrames: 0, snap: {grid: [0.5, 1, 1.5], maxShift: 0.05}}).cues[0].at).toBe(1);
  });
  it('reports unknown kinds instead of throwing', () => {
    const r = eventCues([{id: 'q', t: 1, kind: 'bang' as never}], {fps: 60});
    expect(r.cues).toHaveLength(0);
    expect(r.dropped[0].reason).toBe('unknown-kind');
  });
});

describe('cues check and import', () => {
  it('the synthetic demo sample is clean', () => {
    expect(checkCues(AUDIO_SYNC_SAMPLE)).toEqual({errors: [], warnings: []});
  });
  it('flags each rule', () => {
    const e = (mut: (d: ReturnType<typeof clone>) => void, re: RegExp) => {
      const d = clone();
      mut(d);
      expect(checkCues(d).errors.join('\n')).toMatch(re);
    };
    e((d) => { d.events[2].t = 0.1; }, /sorted/);
    e((d) => { d.events[0].t = -1; }, /negative/);
    e((d) => { d.events[1].id = 'e1'; }, /duplicate id "e1"/);
    e((d) => { d.lines[2].end = 9; }, /after the audio/);
    e((d) => { d.lines[1].status = 'DRIFT'; }, /status is "DRIFT"/);
    e((d) => { d.lines[0].land = {t: 3}; }, /land at 3 s is outside the line/);
    e((d) => { d.events[1].t = 4; }, /outside its line l1/);
    e((d) => { (d as unknown as {events: unknown}).events = 'x'; }, /expected array/);
  });
  it('warns, not fails, when the audio duration is unknown, and accepts an override', () => {
    const d = clone() as unknown as {audio: unknown};
    d.audio = 'a.wav';
    const r = checkCues(d);
    expect(r.errors).toEqual([]);
    expect(r.warnings[0]).toMatch(/duration unknown/);
    expect(checkCues(d, {audioDuration: 5}).errors.join()).toMatch(/after the audio/);
  });
  it('imports words relative to each line, timed words, and frames', () => {
    const r = importCues(AUDIO_SYNC_SAMPLE, {fps: 60});
    expect(r.words.l1[0]).toEqual(['Sound', 0]);
    expect(r.words.l2[2]).toEqual(['follows', 0.75]);
    expect(r.timed).toHaveLength(AUDIO_SYNC_SAMPLE.words.length);
    expect(r.events[1].frame).toBe(91);
    expect(wordsFromCues(AUDIO_SYNC_SAMPLE)[0]).toEqual({text: 'Sound', start: 0.5, end: 0.9});
    expect(beatGridFromCues(AUDIO_SYNC_SAMPLE, true)).toEqual([0, 2, 4, 6]);
  });
  it('CLI: cues_check exits 0 on the sample, 1 on an error, 2 when missing; cues_import writes the words file', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'cues-'));
    writeFileSync(path.join(root, 'video.config.json'), JSON.stringify({cuesFile: 'c.json', wordsFile: 'out/words.json'}));
    const run = (s: string, ...a: string[]) => spawnSync('node', [`scripts/pipeline/${s}.mjs`, '--root', root, ...a], {encoding: 'utf8'});
    expect(run('cues_check').status).toBe(2);
    writeFileSync(path.join(root, 'c.json'), JSON.stringify(AUDIO_SYNC_SAMPLE));
    expect(run('cues_check').status).toBe(0);
    expect(run('cues_import').status).toBe(0);
    const words = JSON.parse(readFileSync(path.join(root, 'out/words.json'), 'utf8')) as Record<string, unknown[]>;
    expect(Object.keys(words)).toEqual(['l1', 'l2', 'l3']);
    expect(JSON.parse(readFileSync(path.join(root, 'out/words.timed.json'), 'utf8')).events).toHaveLength(6);
    const bad = clone();
    bad.lines[0].status = 'BAD';
    writeFileSync(path.join(root, 'c.json'), JSON.stringify(bad));
    const r = run('cues_check');
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/status is "BAD"/);
    expect(run('cues_import').status).toBe(1);
  });
});
