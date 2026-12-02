#!/usr/bin/env node
// SRT / WebVTT export from the caption words a video burns in. Run from the video repo root, BEFORE rendering:
//   node kit/scripts/export_srt.mjs [--config srt.config.json] [--input <file>] [--out <file.srt>] [--offset <s>] [--vtt] [--duration <s>] [--if-present]
// Standalone: Node built-ins and scripts/srt_lib.mjs only; it does not import anything from src/kit.
//
// Source of the words (first that exists): --input, config.input, config.cuesFile of video.config.json (default scripts/cues.json,
// the Whisper export that wordsFromCues() feeds to <Caption timings>), then <wordsFile>.timed.json (default scripts/vo-words.timed.json,
// written by kit:cues-import, the same words in the shape <Caption> takes). Formats read: cues.json ({words: [{w, start, end}]}),
// timed json ({words: [{text, start, end}]}) or a plain array of either. All times are seconds.
// Exit codes: 0 ok (or skipped), 1 the input is missing, empty or invalid, 2 bad usage.
import {existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {DEFAULTS, compareCaptionText, compareCueStarts, cuesToSrt, cuesToVtt, formatTimecode, validateSubtitles, wordsToCues} from './srt_lib.mjs';

const USAGE = `usage: node kit/scripts/export_srt.mjs [options]
  --config <file>     settings (default srt.config.json; optional when not given)
  --input <file>      caption words: cues.json or {words:[{text,start,end}]} (default: see below)
  --out <file>        SRT path (default out/<name>.srt, next to out/<name>.mp4)
  --offset <s>        shift every cue (an intro before the voice)
  --vtt               also write <out>.vtt
  --duration <s>      video length: the last cue must end by then (default: audio.duration + offset when the input has it)
  --if-present        no caption source found -> skip with a notice (exit 0). An input that exists but is empty or invalid still fails.
default input: config.cuesFile of video.config.json (scripts/cues.json), then <wordsFile>.timed.json (scripts/vo-words.timed.json)`;

const VALUE_FLAGS = new Set(['config', 'input', 'out', 'offset', 'duration']);
const BOOL_FLAGS = new Set(['vtt', 'if-present', 'help']);

class UsageError extends Error {}
class InputError extends Error {}

export const parseArgs = (argv) => {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) throw new UsageError(`unexpected argument "${a}"`);
    const eq = a.indexOf('=');
    const name = a.slice(2, eq > 0 ? eq : undefined);
    if (BOOL_FLAGS.has(name)) args[name] = true;
    else if (VALUE_FLAGS.has(name)) {
      const v = eq > 0 ? a.slice(eq + 1) : argv[++i];
      if (v === undefined || (eq < 0 && v.startsWith('--'))) throw new UsageError(`--${name} needs a value`);
      args[name] = v;
    } else throw new UsageError(`unknown option --${name}`);
  }
  return args;
};

const readJson = (file, what) => {
  let text;
  try { text = readFileSync(file, 'utf8'); } catch (e) { throw new InputError(`${what} ${file} cannot be read: ${e.message}`); }
  if (!text.trim()) throw new InputError(`${what} ${file} is empty`);
  try { return JSON.parse(text); } catch (e) { throw new InputError(`${what} ${file} is not valid JSON: ${e.message}`); }
};

const numberOpt = (v, name, {min = 0, exclusiveMin = false} = {}) => {
  const n = typeof v === 'string' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isFinite(n) || (exclusiveMin ? n <= min : n < min)) throw new UsageError(`${name} must be a number ${exclusiveMin ? '>' : '>='} ${min} (got ${JSON.stringify(v)})`);
  return n;
};

/** srt.config.json + defaults + command line -> the settings. Every key is optional. */
export const resolveSettings = (config, args) => {
  const c = config ?? {};
  if (typeof c !== 'object' || Array.isArray(c)) throw new UsageError('srt.config.json must be a JSON object');
  const s = {
    enabled: c.enabled ?? true,
    input: args.input ?? c.input ?? null,
    out: args.out ?? c.out ?? null,
    name: c.name ?? 'video',
    maxChars: numberOpt(c.maxChars ?? DEFAULTS.maxChars, 'maxChars', {min: 1}),
    maxLines: numberOpt(c.maxLines ?? DEFAULTS.maxLines, 'maxLines', {min: 1}),
    minCue: numberOpt(c.minCue ?? DEFAULTS.minCue, 'minCue', {min: 0}),
    maxCue: numberOpt(c.maxCue ?? DEFAULTS.maxCue, 'maxCue', {min: 0, exclusiveMin: true}),
    offsetSeconds: numberOpt(args.offset ?? c.offsetSeconds ?? 0, 'offset', {min: -3600}),
    vtt: Boolean(args.vtt ?? c.vtt ?? false),
    duration: args.duration ?? c.duration ?? null,
    compareWith: c.compareWith ?? null,
  };
  if (typeof s.enabled !== 'boolean') throw new UsageError('enabled must be true or false');
  if (!/^[A-Za-z0-9._-]+$/u.test(s.name)) throw new UsageError(`name "${s.name}" may only use letters, digits, ".", "_" and "-"`);
  if (s.minCue > s.maxCue) throw new UsageError(`minCue (${s.minCue}) is longer than maxCue (${s.maxCue})`);
  if (s.duration !== null) s.duration = numberOpt(s.duration, 'duration', {min: 0, exclusiveMin: true});
  return s;
};

/** Words from cues.json, a timed json or a plain array: {words: [{text, start, end}], audioDuration, kind}. Throws InputError. */
export const readCaptionWords = (data, file) => {
  const list = Array.isArray(data) ? data : Array.isArray(data?.words) ? data.words : null;
  if (!list) throw new InputError(`${file}: expected {"words": [...]} (cues.json or timed words) or an array of words`);
  if (!list.length) throw new InputError(`${file}: no words (the list is empty)`);
  const words = list.map((w, i) => {
    const text = typeof w?.w === 'string' ? w.w : typeof w?.text === 'string' ? w.text : typeof w?.word === 'string' ? w.word : null;
    if (text === null) throw new InputError(`${file}: words[${i}] has no text (expected "w", "text" or "word")`);
    if (typeof w.start !== 'number' || typeof w.end !== 'number' || !Number.isFinite(w.start) || !Number.isFinite(w.end)) throw new InputError(`${file}: words[${i}] ("${text}") needs numeric start and end seconds`);
    if (w.start < 0) throw new InputError(`${file}: words[${i}] ("${text}") starts at a negative time (${w.start})`);
    if (w.end < w.start) throw new InputError(`${file}: words[${i}] ("${text}") ends at ${w.end}, before it starts at ${w.start}`);
    return {text, start: w.start, end: w.end};
  });
  for (let i = 1; i < words.length; i++) if (words[i].start < words[i - 1].start) throw new InputError(`${file}: words[${i}] ("${words[i].text}") starts at ${words[i].start}, before the previous word (${words[i - 1].start}); word times must be sorted`);
  if (!words.some((w) => w.text.trim())) throw new InputError(`${file}: no words (every text is empty)`);
  const a = Array.isArray(data) ? null : data?.audio;
  const audioDuration = a && typeof a === 'object' ? ['duration', 'duration_s', 'seconds'].map((k) => a[k]).find((v) => typeof v === 'number' && Number.isFinite(v) && v > 0) ?? null : null;
  return {words, audioDuration, kind: Array.isArray(data) ? 'word array' : typeof list[0]?.w === 'string' ? 'cues.json' : 'timed words'};
};

/** Where the words are: {file, explicit} or null. */
export const findInput = (settings, root) => {
  if (settings.input) return {file: path.resolve(root, settings.input), explicit: true};
  let cuesFile = 'scripts/cues.json';
  let wordsFile = 'scripts/vo-words.json';
  const vc = path.join(root, 'video.config.json');
  if (existsSync(vc)) {
    const cfg = readJson(vc, 'video.config.json');
    if (typeof cfg.cuesFile === 'string') cuesFile = cfg.cuesFile;
    if (typeof cfg.wordsFile === 'string') wordsFile = cfg.wordsFile;
  }
  const timed = `${wordsFile.replace(/\.json$/u, '')}.timed.json`;
  for (const rel of [cuesFile, timed]) if (existsSync(path.join(root, rel))) return {file: path.join(root, rel), explicit: false, cuesFile, timed};
  return null;
};

export const run = (argv, root = process.cwd()) => {
  const log = (m) => console.log(m);
  let args;
  try { args = parseArgs(argv); } catch (e) { console.error(`${e.message}\n${USAGE}`); return 2; }
  if (args.help) { log(USAGE); return 0; }
  try {
    const configPath = path.resolve(root, args.config ?? 'srt.config.json');
    let config = {};
    if (existsSync(configPath)) config = readJson(configPath, 'config');
    else if (args.config) throw new InputError(`config ${configPath} not found`);
    const s = resolveSettings(config, args);
    if (!s.enabled) { log('srt: disabled in srt.config.json ("enabled": false), nothing exported'); return 0; }

    const found = findInput(s, root);
    if (!found) {
      if (args['if-present']) { log('srt: no caption source found (scripts/cues.json or scripts/vo-words.timed.json), nothing exported. Run kit:cues-import or pass --input; without --if-present this is an error.'); return 0; }
      throw new InputError('no caption source found: looked for scripts/cues.json and scripts/vo-words.timed.json (see video.config.json cuesFile / wordsFile). Pass --input <file>.');
    }
    if (!existsSync(found.file)) throw new InputError(`input ${found.file} not found`);
    const rel = (f) => path.relative(root, f) || f;
    const {words, audioDuration, kind} = readCaptionWords(readJson(found.file, 'input'), rel(found.file));

    const offset = s.offsetSeconds;
    const duration = s.duration ?? (audioDuration !== null ? audioDuration + offset : null);
    const lib = {maxChars: s.maxChars, maxLines: s.maxLines, minCue: s.minCue, maxCue: s.maxCue, offsetSeconds: offset, maxEnd: duration};
    const cues = wordsToCues(words, lib);
    const srt = cuesToSrt(cues, lib);
    if (!srt) throw new InputError(`${rel(found.file)}: the words produced no cues`);

    const outSrt = path.resolve(root, s.out ?? path.join('out', `${s.name}.srt`));
    mkdirSync(path.dirname(outSrt), {recursive: true});
    writeFileSync(outSrt, srt, 'utf8');
    const written = [{file: outSrt, format: 'srt'}];
    if (s.vtt) { const outVtt = outSrt.replace(/\.srt$/iu, '') + '.vtt'; writeFileSync(outVtt, cuesToVtt(cues, lib), 'utf8'); written.push({file: outVtt, format: 'vtt'}); }
    log(`srt: ${kind} ${rel(found.file)} (${words.length} words) -> ${written.map((w) => rel(w.file)).join(', ')}`);

    // ---- validation: read the files back from disk, never trust what was just generated
    const errors = [];
    const warnings = [];
    let stats = null;
    for (const w of written) {
      const back = readFileSync(w.file, 'utf8');
      const v = validateSubtitles(back, {format: w.format, maxChars: s.maxChars, maxLines: s.maxLines, minCue: s.minCue, maxCue: s.maxCue, duration});
      errors.push(...v.errors.map((m) => `${rel(w.file)}: ${m}`));
      warnings.push(...v.warnings.map((m) => `${rel(w.file)}: ${m}`));
      if (w.format === 'srt') stats = v.stats;
    }
    if (duration === null) warnings.push('video duration unknown (pass --duration <s>, set "duration" in srt.config.json, or use an input with audio.duration): the last cue was not checked against the video length');

    // ---- the SRT text must equal the caption words word for word (line breaks ignored); a difference means the voiceover or script
    // changed after the captions were made. Compared with the words it was built from and with every other known caption source.
    const srtBack = readFileSync(written[0].file, 'utf8');
    const sources = [{label: rel(found.file), words}];
    const others = s.compareWith === false ? [] : s.compareWith ? [].concat(s.compareWith).map((f) => ({file: path.resolve(root, f), explicit: true})) : [found.cuesFile, found.timed].filter(Boolean).map((f) => ({file: path.resolve(root, f), explicit: false}));
    for (const o of others) {
      if (path.resolve(o.file) === path.resolve(found.file)) continue;
      if (!existsSync(o.file)) { if (o.explicit) errors.push(`compareWith: ${rel(o.file)} not found`); continue; }
      try { sources.push({label: rel(o.file), words: readCaptionWords(readJson(o.file, 'compareWith'), rel(o.file)).words}); } catch (e) { errors.push(`compareWith: ${e.message}`); }
    }
    const textNotes = [];
    for (const src of sources) {
      const cmp = compareCaptionText(srtBack, src.words);
      if (!cmp.equal) {
        const d = cmp.firstDifference;
        errors.push(`text differs from ${src.label}: ${cmp.differences} word position(s) differ (SRT has ${cmp.actualCount} words, ${src.label} has ${cmp.expectedCount}); first at word ${d.position}: expected ${JSON.stringify(d.expected)}, SRT has ${JSON.stringify(d.actual)} (around: "${d.context}"). The voiceover or script changed after the captions were made: re-export cues.json / re-run kit:cues-import, then export again.`);
        continue;
      }
      const t = compareCueStarts(srtBack, src.words, {offsetSeconds: offset});
      if (t.mismatches.length) { const m = t.mismatches[0]; errors.push(`times differ from ${src.label}: cue ${m.cue} starts at ${formatTimecode(m.actualMs)}, its first word starts at ${m.expectedMs === null ? 'an unknown time' : formatTimecode(m.expectedMs)} (${t.mismatches.length} cue(s) affected)`); continue; }
      textNotes.push(`${src.label} (${src.words.length} words)`);
    }

    // ---- summary
    const sec = (x) => `${x.seconds.toFixed(2)} s (cue ${x.index})`;
    if (stats?.cues) log(`srt: ${stats.cues} cues | shortest ${sec(stats.shortest)} | longest ${sec(stats.longest)} | max ${stats.maxCps.cps.toFixed(1)} chars/s (cue ${stats.maxCps.index})`);
    if (duration !== null) log(`srt: last cue ends within the video length (${duration.toFixed(2)} s${s.duration === null ? ', audio.duration + offset' : ''}): ${errors.some((e) => /after the video/u.test(e)) ? 'NO' : 'yes'}`);
    if (textNotes.length) log(`srt: text and cue start times equal the caption words of ${textNotes.join(' and ')}`);
    for (const w of warnings) console.error(`srt: warning ${w}`);
    for (const e of errors) console.error(`srt: ERROR ${e}`);
    if (errors.length) { console.error(`srt: FAILED with ${errors.length} error(s); the files were kept for inspection, do not publish them`); return 1; }
    log(`srt: OK${warnings.length ? `, ${warnings.length} warning(s)` : ''}`);
    return 0;
  } catch (e) {
    if (e instanceof UsageError) { console.error(`srt: ${e.message}\n${USAGE}`); return 2; }
    if (e instanceof InputError || e instanceof RangeError || e instanceof TypeError) { console.error(`srt: ERROR ${e.message}`); return 1; }
    throw e;
  }
};

// Run only as a script, also when kit/ is reached through a symlink (import.meta.url is the real path, argv[1] may not be).
const isMain = (() => { try { return Boolean(process.argv[1]) && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href; } catch { return false; } })();
if (isMain) process.exit(run(process.argv.slice(2)));
