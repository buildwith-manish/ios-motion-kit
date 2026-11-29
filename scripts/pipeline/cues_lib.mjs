// Pure logic for cues.json (voiceover_sync_v2): validation and conversion to the pipeline's word formats. No I/O, no clock.
import fs from 'node:fs';
import path from 'node:path';
import {HERE, validate} from './lib.mjs';

export const cuesSchema = () => JSON.parse(fs.readFileSync(path.join(HERE, 'cues.schema.json'), 'utf8'));

const EPS = 1e-6;
const r3 = (n) => Math.round(n * 1000) / 1000;
const num = (x) => typeof x === 'number' && Number.isFinite(x);

/** Audio duration in seconds from `audio` ({duration|duration_s|seconds}) or undefined. */
export const audioDurationOf = (data) => {
  const a = data?.audio;
  if (a && typeof a === 'object') for (const k of ['duration', 'duration_s', 'seconds']) if (num(a[k])) return a[k];
  return undefined;
};

/**
 * Checks a parsed cues.json. Errors fail the build; warnings are informational.
 * @param {object} data parsed cues.json
 * @param {{audioDuration?: number}} [opts] overrides data.audio.duration
 * @returns {{errors: string[], warnings: string[]}}
 */
export const checkCues = (data, opts = {}) => {
  const errors = validate(data, cuesSchema(), 'cues');
  const warnings = [];
  if (errors.length) return {errors, warnings};
  const dur = opts.audioDuration ?? audioDurationOf(data);
  if (dur === undefined) warnings.push('audio duration unknown (audio.duration missing): lines are not checked against it; pass --audio-duration <s>');
  const sorted = (arr, get, what) => {
    for (let i = 1; i < arr.length; i++) if (get(arr[i]) < get(arr[i - 1]) - EPS) { errors.push(`${what}[${i}]: time ${get(arr[i])} is earlier than the previous (${get(arr[i - 1])}); times must be sorted`); break; }
  };
  const neg = (v, where) => { if (v < 0) errors.push(`${where}: negative time ${v}`); };
  const unique = (arr, what) => {
    const seen = new Set();
    for (const x of arr) { const k = String(x.id); if (seen.has(k)) errors.push(`${what}: duplicate id "${k}"`); seen.add(k); }
  };
  unique(data.events, 'events');
  unique(data.lines, 'lines');
  data.events.forEach((e, i) => neg(e.t, `events[${i}] (${e.id})`));
  sorted(data.events, (e) => e.t, 'events');
  const byId = new Map(data.lines.map((l) => [String(l.id), l]));
  data.lines.forEach((l, i) => {
    const w = `lines[${i}] (${l.id})`;
    neg(l.start, w); neg(l.end, w);
    if (l.end <= l.start) errors.push(`${w}: end ${l.end} is not after start ${l.start}`);
    if (dur !== undefined && l.end > dur + EPS) errors.push(`${w}: ends at ${l.end} s, after the audio (${r3(dur)} s)`);
    if (String(l.status ?? '').toUpperCase() !== 'OK') errors.push(`${w}: status is "${l.status ?? 'missing'}", expected OK`);
    if (l.land && num(l.land.t) && (l.land.t < l.start - EPS || l.land.t > l.end + EPS)) errors.push(`${w}: land at ${l.land.t} s is outside the line (${l.start}-${l.end})`);
  });
  sorted(data.lines, (l) => l.start, 'lines');
  for (let i = 1; i < data.lines.length; i++) if (data.lines[i].start < data.lines[i - 1].end - EPS) warnings.push(`lines[${i}] (${data.lines[i].id}) overlaps the previous line`);
  data.events.forEach((e, i) => {
    if (e.kind !== 'land' || e.ref === null || e.ref === undefined) return;
    const l = byId.get(String(e.ref));
    if (l && (e.t < l.start - EPS || e.t > l.end + EPS)) errors.push(`events[${i}] (${e.id}): land at ${e.t} s is outside its line ${e.ref} (${l.start}-${l.end})`);
  });
  data.words.forEach((w, i) => {
    neg(w.start, `words[${i}] (${w.w})`);
    if (w.end < w.start) errors.push(`words[${i}] (${w.w}): end ${w.end} is before start ${w.start}`);
    if (w.line !== undefined && w.line !== null && !byId.has(String(w.line))) warnings.push(`words[${i}] (${w.w}): unknown line "${w.line}"`);
    if (dur !== undefined && w.end > dur + EPS) errors.push(`words[${i}] (${w.w}): ends at ${w.end} s, after the audio (${r3(dur)} s)`);
  });
  sorted(data.words, (w) => w.start, 'words');
  if (data.beats) {
    for (const k of ['beats', 'downbeats']) {
      const a = data.beats[k];
      if (!a) continue;
      a.forEach((t, i) => neg(t, `beats.${k}[${i}]`));
      sorted(a, (t) => t, `beats.${k}`);
    }
  }
  return {errors, warnings};
};

/**
 * cues.json -> the formats the pipeline and kit already read.
 *  words:  wordsFile format {line id: [[word, seconds from the line start], ...]} (what vo_words.py writes; vo_layout reads it)
 *  timed:  [{text, start, end}] in audio seconds (parseTimedWordsJson / TimingTimeline)
 *  events: [{id, t, kind, ref, frame}] with frame = round(t * fps)
 *  beats:  {bpm, beats, downbeats} or null
 * A word belongs to the line named by `word.line`, else the line containing its start; unplaced words are only in `timed`.
 */
export const importCues = (data, {fps}) => {
  const lines = data.lines;
  const byId = new Map(lines.map((l) => [String(l.id), l]));
  const words = {};
  for (const l of lines) words[String(l.id)] = [];
  const timed = data.words.map((w) => ({text: w.w, start: r3(w.start), end: r3(w.end)}));
  for (const w of data.words) {
    const l = (w.line !== undefined && w.line !== null ? byId.get(String(w.line)) : undefined) ?? lines.find((x) => w.start >= x.start - EPS && w.start <= x.end + EPS);
    if (l) words[String(l.id)].push([w.w, r3(Math.max(0, w.start - l.start))]);
  }
  const events = data.events.map((e) => ({id: String(e.id), t: r3(e.t), kind: e.kind, ref: e.ref ?? null, frame: Math.round(e.t * fps + 1e-9)}));
  return {words, timed, events, beats: data.beats ?? null};
};
