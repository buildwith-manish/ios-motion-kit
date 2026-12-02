// Pure SRT / WebVTT logic. No I/O, no clock, no imports: everything takes and returns plain data. Times are SECONDS in the API;
// inside, every time is an integer number of milliseconds so rounding never makes two cues overlap by a float error.
// Used by scripts/export_srt.mjs. Standalone on purpose: it does not import anything from src/kit.

export const DEFAULTS = Object.freeze({
  maxChars: 42, // per line
  maxLines: 2, // per cue
  minCue: 1.0, // seconds; a cue is extended into the silence after it (never into the next cue)
  maxCue: 6, // seconds; a longer cue is split
  offsetSeconds: 0, // added to every cue (intro before the voice)
  maxEnd: null, // seconds; the video length: a short last cue is not extended past it
  mergeGap: 0.5, // seconds; a cue shorter than minCue may merge with its neighbour when the gap is at most this
  breakOnGap: 0.7, // wordsToCues: new cue after a silence longer than this (same default as Caption pagination)
  sentenceMinWords: 4, // wordsToCues: break after . ! ? once a cue has this many words (same as Caption pagination)
  maxCps: 20, // validateSubtitles: warn above this many characters per second
});

const len = (s) => Array.from(s).length;
const toMs = (sec, what = 'time') => {
  if (typeof sec !== 'number' || !Number.isFinite(sec)) throw new TypeError(`${what}: ${String(sec)} is not a finite number of seconds`);
  return Math.round(sec * 1000);
};
const pad = (n, w) => String(n).padStart(w, '0');

/** 3723456 ms -> "01:02:03,456" (SRT) or "01:02:03.456" (WebVTT, sep "."). */
export const formatTimecode = (ms, sep = ',') => {
  if (!Number.isInteger(ms) || ms < 0) throw new RangeError(`timecode: ${ms} ms is not a non-negative integer`);
  return `${pad(Math.floor(ms / 3600000), 2)}:${pad(Math.floor(ms / 60000) % 60, 2)}:${pad(Math.floor(ms / 1000) % 60, 2)}${sep}${pad(ms % 1000, 3)}`;
};
/** Seconds (number) -> SRT timecode. */
export const formatSrtTime = (seconds) => formatTimecode(toMs(seconds), ',');
export const formatVttTime = (seconds) => formatTimecode(toMs(seconds), '.');

// ---------------------------------------------------------------- words, units, line wrapping

const SCALE_WORDS = new Set(['%', 'percent', 'k', 'm', 'b', 'bn', 'mn', 'million', 'billion', 'trillion', 'thousand']);
const CURRENCY_ALONE = /^[$€£¥₹]$/u;
const shouldGlue = (cur, next) => {
  const last = cur.split(' ').pop();
  if (CURRENCY_ALONE.test(last)) return /\d/u.test(next); // "$ 43.8K"
  if (/\d/u.test(last)) return SCALE_WORDS.has(next.toLowerCase().replace(/[.,;:!?)"'\u201D\u2019]+$/u, '')); // "3.5 %", "43.8 billion"
  return false;
};

/**
 * Splits text into units that must stay on one line. A unit is one whitespace-delimited word; a number or currency amount is
 * never cut ("$43.8K", "12,400", "3.5%" are single words), and a lone currency sign or a number followed by a scale word
 * ("$ 43", "43.8 billion", "3.5 %") is glued into one unit.
 */
export const protectedUnits = (text) => {
  const tokens = String(text).trim().split(/\s+/u).filter(Boolean);
  const units = [];
  for (let i = 0; i < tokens.length; i++) {
    let unit = tokens[i];
    while (i + 1 < tokens.length && shouldGlue(unit, tokens[i + 1])) unit += ` ${tokens[++i]}`;
    units.push(unit);
  }
  return units;
};

/**
 * Breaks text (or units) into at most `maxLines` lines of at most `maxChars` characters, only between words. Uses the fewest
 * lines that fit, then balances them (minimum sum of squared line lengths). Returns null when it cannot be done in maxLines.
 * A single word longer than maxChars stays on its own line (validation reports it).
 */
export const wrapLines = (input, {maxChars = DEFAULTS.maxChars, maxLines = DEFAULTS.maxLines} = {}) => {
  const units = (Array.isArray(input) ? input : protectedUnits(input)).flatMap((u) => (len(u) > maxChars ? u.split(' ') : [u]));
  if (!units.length) return [];
  const lens = units.map(len);
  let n = 1;
  let cur = 0;
  for (const l of lens) {
    if (cur === 0) cur = l;
    else if (cur + 1 + l <= maxChars) cur += 1 + l;
    else { n++; cur = l; }
  }
  if (n > maxLines) return null;
  if (n === 1) return [units.join(' ')];
  const m = units.length;
  const prefix = [0];
  for (const l of lens) prefix.push(prefix[prefix.length - 1] + l);
  const lineLen = (i, j) => prefix[j] - prefix[i] + (j - i - 1);
  const INF = Number.POSITIVE_INFINITY;
  const cost = Array.from({length: n + 1}, () => new Array(m + 1).fill(INF));
  const from = Array.from({length: n + 1}, () => new Array(m + 1).fill(-1));
  cost[0][0] = 0;
  for (let k = 1; k <= n; k++) {
    for (let j = k; j <= m; j++) {
      for (let i = k - 1; i < j; i++) {
        if (cost[k - 1][i] === INF) continue;
        const L = lineLen(i, j);
        if (L > maxChars && j - i > 1) continue;
        const c = cost[k - 1][i] + L * L;
        if (c < cost[k][j]) { cost[k][j] = c; from[k][j] = i; }
      }
    }
  }
  const lines = [];
  for (let k = n, j = m; k >= 1; k--) { const i = from[k][j]; lines.unshift(units.slice(i, j).join(' ')); j = i; }
  return lines;
};

const unitChars = (units) => units.reduce((a, u) => a + len(u), 0) + Math.max(0, units.length - 1);
const endsClause = (u) => /[.!?;:,)\u2026][)"'\u201D\u2019]*$/u.test(u);

/**
 * Splits units into chunks that each wrap into maxLines lines, preferring to cut after punctuation. With `minChunks`, keeps
 * splitting the longest chunk until there are that many (or no chunk has two units left).
 */
export const splitUnits = (units, {maxChars, maxLines, minChunks = 1}) => {
  const fits = (us) => wrapLines(us, {maxChars, maxLines}) !== null;
  const chunks = [];
  let cur = [];
  for (const u of units) {
    while (cur.length && !fits([...cur, u])) {
      const total = unitChars(cur);
      let cut = -1;
      for (let j = 1; j < cur.length; j++) if (endsClause(cur[j - 1]) && unitChars(cur.slice(0, j)) >= 0.4 * total) cut = j;
      if (cut > 0) { chunks.push(cur.slice(0, cut)); cur = cur.slice(cut); } else { chunks.push(cur); cur = []; }
    }
    cur.push(u);
  }
  if (cur.length) chunks.push(cur);
  while (chunks.length < minChunks) {
    let bi = -1;
    for (let i = 0; i < chunks.length; i++) if (chunks[i].length > 1 && (bi < 0 || unitChars(chunks[i]) > unitChars(chunks[bi]))) bi = i;
    if (bi < 0) break;
    const c = chunks[bi];
    const half = unitChars(c) / 2;
    let best = 1;
    let bestScore = Infinity;
    for (let j = 1; j < c.length; j++) {
      const score = Math.abs(unitChars(c.slice(0, j)) - half) - (endsClause(c[j - 1]) ? 3 : 0);
      if (score < bestScore) { bestScore = score; best = j; }
    }
    chunks.splice(bi, 1, c.slice(0, best), c.slice(best));
  }
  return chunks;
};

// ---------------------------------------------------------------- words -> cues

/**
 * Groups timed words [{text, start, end}] (seconds) into cues [{start, end, text}] with the same break rules as the burned-in
 * Caption pagination (silence over breakOnGap, sentence end after sentenceMinWords) plus the subtitle limits (lines, chars, maxCue).
 * Words are never changed, dropped or reordered: joining all cue texts with a space gives the words joined with a space.
 */
export const wordsToCues = (words, options = {}) => {
  const o = {...DEFAULTS, ...options};
  if (!Array.isArray(words)) throw new TypeError('words must be an array of {text, start, end}');
  const cues = [];
  let cur = [];
  const emit = (ws) => cues.push({start: ws[0].start, end: ws[ws.length - 1].end, text: ws.map((w) => w.text).join(' ')});
  const flush = () => { if (cur.length) emit(cur); cur = []; };
  // On overflow, cut after the last clause end (. ! ? ; : ,) that leaves at least 40 % of the cue before it, not in mid-phrase.
  const flushAtClause = () => {
    const total = cur.reduce((a, w) => a + len(w.text) + 1, 0);
    let cut = -1;
    let before = 0;
    for (let j = 1; j < cur.length; j++) { before += len(cur[j - 1].text) + 1; if (endsClause(cur[j - 1].text) && before >= 0.4 * total) cut = j; }
    if (cut > 0) { emit(cur.slice(0, cut)); cur = cur.slice(cut); } else flush();
  };
  words.forEach((w, i) => {
    if (typeof w?.text !== 'string') throw new TypeError(`word ${i}: "text" must be a string`);
    toMs(w.start, `word ${i} (${w.text}) start`); toMs(w.end, `word ${i} (${w.text}) end`);
    if (w.end < w.start) throw new RangeError(`word ${i} (${w.text}): end ${w.end} is before start ${w.start}`);
    if (!w.text.trim()) return;
    if (cur.length) {
      const last = cur[cur.length - 1];
      const pause = w.start - last.end > o.breakOnGap;
      const sentence = /[.!?\u061F\u3002][)"'\u201D\u2019]*$/u.test(last.text) && cur.length >= o.sentenceMinWords;
      const tooLong = w.end - cur[0].start > o.maxCue;
      const overflow = wrapLines(protectedUnits([...cur.map((x) => x.text), w.text].join(' ')), o) === null;
      if (pause || sentence) flush();
      else if (tooLong || overflow) { flushAtClause(); while (cur.length && wrapLines(protectedUnits([...cur.map((x) => x.text), w.text].join(' ')), o) === null) flushAtClause(); }
    }
    cur.push({text: w.text.trim(), start: w.start, end: w.end});
  });
  flush();
  return cues;
};

// ---------------------------------------------------------------- cues -> final layout

/**
 * The final cue list used by cuesToSrt / cuesToVtt: [{index, startMs, endMs, start, end, lines, text}].
 * Input [{start, end, text}] in seconds. Throws RangeError for end <= start or a negative time. Cues with no text are dropped.
 * Steps: shift by offsetSeconds, split cues that do not fit (maxLines x maxChars) or last longer than maxCue, trim overlaps,
 * merge a too-short cue with a close neighbour when it still fits, extend short cues into the silence after them (up to maxEnd).
 */
export const layoutCues = (cues, options = {}) => {
  const o = {...DEFAULTS, ...options};
  if (!Array.isArray(cues)) throw new TypeError('cues must be an array of {start, end, text}');
  const wrapOpts = {maxChars: o.maxChars, maxLines: o.maxLines};
  const minMs = toMs(o.minCue, 'minCue');
  const maxMs = toMs(o.maxCue, 'maxCue');
  const offMs = toMs(o.offsetSeconds, 'offsetSeconds');
  const mergeMs = toMs(o.mergeGap, 'mergeGap');
  const endLimit = o.maxEnd === null || o.maxEnd === undefined ? null : toMs(o.maxEnd, 'maxEnd');
  if (o.maxChars < 1 || o.maxLines < 1) throw new RangeError('maxChars and maxLines must be at least 1');

  const input = cues.map((c, i) => {
    if (typeof c?.text !== 'string') throw new TypeError(`cue ${i + 1}: "text" must be a string`);
    const s = toMs(c.start, `cue ${i + 1} start`);
    const e = toMs(c.end, `cue ${i + 1} end`);
    if (c.end <= c.start || e <= s) throw new RangeError(`cue ${i + 1} ("${c.text.slice(0, 30)}"): end ${c.end} is not after start ${c.start}`);
    if (s + offMs < 0) throw new RangeError(`cue ${i + 1}: start ${c.start} + offset ${o.offsetSeconds} is negative`);
    return {s: s + offMs, e: e + offMs, units: protectedUnits(c.text), order: i};
  }).filter((c) => c.units.length).sort((a, b) => a.s - b.s || a.order - b.order);

  // 1. split what does not fit or lasts too long; time is shared in proportion to the characters
  let segs = [];
  for (const c of input) {
    const minChunks = Math.max(1, Math.ceil((c.e - c.s) / maxMs));
    const chunks = splitUnits(c.units, {...wrapOpts, minChunks});
    if (chunks.length === 1) { segs.push({s: c.s, e: c.e, units: chunks[0]}); continue; }
    const total = chunks.reduce((a, ch) => a + unitChars(ch), 0);
    let cum = 0;
    let prev = c.s;
    chunks.forEach((ch, k) => {
      cum += unitChars(ch);
      const end = k === chunks.length - 1 ? c.e : Math.max(prev + 1, c.s + Math.round(((c.e - c.s) * cum) / total));
      segs.push({s: prev, e: end, units: ch});
      prev = end;
    });
  }

  // 2. no overlap: trim the earlier cue; if both start together, the later one moves to the earlier one's end
  const flat = [];
  for (const seg of segs) {
    const p = flat[flat.length - 1];
    if (p && seg.s < p.e) {
      if (seg.s > p.s) p.e = seg.s;
      else { const dur = seg.e - seg.s; seg.s = p.e; seg.e = Math.max(seg.e, seg.s + Math.max(1, dur)); }
    }
    flat.push(seg);
  }
  segs = flat;

  // 3. merge a too-short cue with its neighbour when the pair still fits and is close in time
  for (let i = 0; i < segs.length - 1;) {
    const a = segs[i];
    const b = segs[i + 1];
    const short = a.e - a.s < minMs || b.e - b.s < minMs;
    const merged = [...a.units, ...b.units];
    if (short && b.s - a.e <= mergeMs && b.e - a.s <= maxMs && wrapLines(merged, wrapOpts) !== null) { segs.splice(i, 2, {s: a.s, e: b.e, units: merged}); } else i++;
  }

  // 4. minimum length: extend into the silence after the cue, never into the next cue and never past maxEnd (the video end).
  // A cue that already ends after maxEnd is left as it is: validateSubtitles reports it instead of hiding it.
  segs.forEach((seg, i) => {
    const limit = i + 1 < segs.length ? segs[i + 1].s : endLimit ?? Number.POSITIVE_INFINITY;
    if (seg.e - seg.s < minMs) seg.e = Math.max(seg.e, Math.min(seg.s + minMs, limit));
  });

  return segs.map((seg, i) => {
    const lines = wrapLines(seg.units, wrapOpts) ?? [seg.units.join(' ')];
    return {index: i + 1, startMs: seg.s, endMs: seg.e, start: seg.s / 1000, end: seg.e / 1000, lines, text: lines.join(' ')};
  });
};

/** SRT text: "1\n00:00:00,500 --> 00:00:02,000\nline\nline\n\n2\n..." with a trailing newline; '' for no cues. UTF-8 is the caller's encoding. */
export const cuesToSrt = (cues, options = {}) => {
  const list = layoutCues(cues, options);
  if (!list.length) return '';
  return `${list.map((c) => `${c.index}\n${formatTimecode(c.startMs, ',')} --> ${formatTimecode(c.endMs, ',')}\n${c.lines.join('\n')}`).join('\n\n')}\n`;
};

/** WebVTT text from the same layout ("WEBVTT" header, '.' in timecodes, & < > escaped). */
export const cuesToVtt = (cues, options = {}) => {
  const list = layoutCues(cues, options);
  const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const body = list.map((c) => `${c.index}\n${formatTimecode(c.startMs, '.')} --> ${formatTimecode(c.endMs, '.')}\n${c.lines.map(esc).join('\n')}`).join('\n\n');
  return `WEBVTT\n\n${body}${body ? '\n' : ''}`;
};

// ---------------------------------------------------------------- reading a file back, checking it

const SRT_TIME = /^(\d{2,}):([0-5]\d):([0-5]\d),(\d{3}) --> (\d{2,}):([0-5]\d):([0-5]\d),(\d{3})$/u;
const VTT_TIME = /^(\d{2,}):([0-5]\d):([0-5]\d)\.(\d{3}) --> (\d{2,}):([0-5]\d):([0-5]\d)\.(\d{3})$/u;
const toMsParts = (h, m, s, ms) => ((Number(h) * 60 + Number(m)) * 60 + Number(s)) * 1000 + Number(ms);

/** Reads SRT (default) or WebVTT text: {cues: [{block, index, startMs, endMs, lines}], problems: string[]}. */
export const parseSubtitles = (text, format = 'srt') => {
  const problems = [];
  const raw = String(text).replace(/^\uFEFF/u, '').replace(/\r\n?/gu, '\n');
  let blocks = raw.split(/\n{2,}/u).map((b) => b.replace(/^\n+|\n+$/gu, '')).filter((b) => b.length);
  if (format === 'vtt') {
    if (!blocks.length || !/^WEBVTT(\s|$)/u.test(blocks[0])) problems.push('missing WEBVTT header');
    else blocks = blocks.slice(1);
  }
  const re = format === 'vtt' ? VTT_TIME : SRT_TIME;
  const cues = [];
  blocks.forEach((block, i) => {
    const lines = block.split('\n');
    const ti = lines.findIndex((l) => l.includes('-->'));
    if (ti < 0 || (format === 'srt' && ti !== 1)) { problems.push(`block ${i + 1}: no timing line in the expected place`); return; }
    const m = re.exec(lines[ti]);
    if (!m) { problems.push(`block ${i + 1}: malformed timecode "${lines[ti]}" (expected HH:MM:SS${format === 'vtt' ? '.' : ','}mmm --> HH:MM:SS${format === 'vtt' ? '.' : ','}mmm)`); return; }
    const unesc = (s) => (format === 'vtt' ? s.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&') : s);
    cues.push({block: i + 1, index: ti > 0 ? lines[0].trim() : null, startMs: toMsParts(m[1], m[2], m[3], m[4]), endMs: toMsParts(m[5], m[6], m[7], m[8]), lines: lines.slice(ti + 1).map(unesc)});
  });
  return {cues, problems};
};

/**
 * Checks SRT (or VTT) text. Errors: numbering not 1..n, malformed or non-increasing times, end <= start, overlap, empty cue,
 * a line over maxChars, more than maxLines lines, a cue ending after `duration`, missing trailing newline.
 * Warnings: cue shorter than minCue or longer than maxCue, more than maxCps characters per second.
 * stats: {cues, shortest, longest, maxCps} (each {index, seconds|cps}) or null entries when there are no cues.
 */
export const validateSubtitles = (text, options = {}) => {
  const o = {...DEFAULTS, ...options};
  const format = options.format ?? 'srt';
  const errors = [];
  const warnings = [];
  const {cues, problems} = parseSubtitles(text, format);
  errors.push(...problems);
  if (!String(text).endsWith('\n')) errors.push('file does not end with a newline');
  if (!cues.length && !problems.length) errors.push('no cues');
  const dur = (c) => (c.endMs - c.startMs) / 1000;
  let shortest = null;
  let longest = null;
  let maxCps = null;
  cues.forEach((c, i) => {
    const n = i + 1;
    if (format === 'srt' && c.index !== String(n)) errors.push(`cue ${n}: numbered "${c.index}", expected ${n} (numbering must be continuous from 1)`);
    if (c.endMs <= c.startMs) errors.push(`cue ${n}: end ${formatTimecode(c.endMs)} is not after start ${formatTimecode(c.startMs)}`);
    if (i > 0) {
      const p = cues[i - 1];
      if (c.startMs < p.startMs) errors.push(`cue ${n}: starts at ${formatTimecode(c.startMs)}, before cue ${n - 1} (${formatTimecode(p.startMs)}); times must increase`);
      else if (c.startMs < p.endMs) errors.push(`cue ${n}: starts at ${formatTimecode(c.startMs)}, before cue ${n - 1} ends (${formatTimecode(p.endMs)}); cues overlap`);
    }
    const body = c.lines.map((l) => l.trim()).filter(Boolean);
    if (!body.length) errors.push(`cue ${n}: empty`);
    if (c.lines.length > o.maxLines) errors.push(`cue ${n}: ${c.lines.length} lines, at most ${o.maxLines} allowed`);
    c.lines.forEach((l, k) => { if (len(l) > o.maxChars) errors.push(`cue ${n} line ${k + 1}: ${len(l)} characters, at most ${o.maxChars} allowed ("${l}")`); });
    if (o.duration !== undefined && o.duration !== null && c.endMs > toMs(o.duration, 'duration')) errors.push(`cue ${n}: ends at ${formatTimecode(c.endMs)}, after the video (${o.duration} s)`);
    const d = dur(c);
    if (d > 0) {
      if (!shortest || d < shortest.seconds) shortest = {index: n, seconds: d};
      if (!longest || d > longest.seconds) longest = {index: n, seconds: d};
      const cps = len(body.join(' ')) / d;
      if (!maxCps || cps > maxCps.cps) maxCps = {index: n, cps};
      if (d < o.minCue - 0.0005) warnings.push(`cue ${n}: ${d.toFixed(2)} s, shorter than the ${o.minCue} s minimum`);
      if (d > o.maxCue + 0.0005) warnings.push(`cue ${n}: ${d.toFixed(2)} s, longer than the ${o.maxCue} s maximum`);
      if (cps > o.maxCps) warnings.push(`cue ${n}: ${cps.toFixed(1)} characters per second, above ${o.maxCps} (hard to read)`);
    }
  });
  return {errors, warnings, stats: {cues: cues.length, shortest, longest, maxCps}};
};

/** Words of text as the comparison sees them: split on any whitespace (line breaks included). */
export const wordList = (text) => String(text).split(/\s+/u).filter(Boolean);

/**
 * Compares the text of an SRT/VTT file with the caption words, word for word, ignoring line breaks and cue boundaries.
 * `expected` is a string or an array of word strings / {text}. Returns {equal, expectedCount, actualCount, firstDifference, differences}.
 * firstDifference: {position (1-based word), expected, actual, context} or null. differences: how many positions differ (aligned by position).
 */
export const compareCaptionText = (subtitleText, expected, format = 'srt') => {
  const {cues} = parseSubtitles(subtitleText, format);
  const actual = cues.flatMap((c) => wordList(c.lines.join(' ')));
  const want = (Array.isArray(expected) ? expected.map((w) => (typeof w === 'string' ? w : w.text)).join(' ') : String(expected));
  const exp = wordList(want);
  const n = Math.max(actual.length, exp.length);
  let first = null;
  let differences = 0;
  for (let i = 0; i < n; i++) {
    if (actual[i] === exp[i]) continue;
    differences++;
    if (!first) first = {position: i + 1, expected: exp[i] ?? null, actual: actual[i] ?? null, context: exp.slice(Math.max(0, i - 3), i + 4).join(' ')};
  }
  return {equal: differences === 0, expectedCount: exp.length, actualCount: actual.length, firstDifference: first, differences};
};

/**
 * Checks that each cue starts when its first word starts (offsetSeconds added), so the file has the word timings of `words`
 * and not only the same text. Meant to run after compareCaptionText found the text equal. words: [{text, start}] in seconds.
 * Returns {checked, mismatches: [{cue, expectedMs, actualMs}]}; a cue whose first word cannot be found is counted as a mismatch.
 */
export const compareCueStarts = (subtitleText, words, {offsetSeconds = 0, toleranceMs = 1, format = 'srt'} = {}) => {
  const {cues} = parseSubtitles(subtitleText, format);
  const startAtToken = new Map();
  let token = 0;
  for (const w of words) {
    const n = wordList(w.text).length;
    if (n) { startAtToken.set(token, Math.round((w.start + offsetSeconds) * 1000)); token += n; }
  }
  const mismatches = [];
  let at = 0;
  cues.forEach((c, i) => {
    const expectedMs = startAtToken.get(at);
    if (expectedMs === undefined || Math.abs(expectedMs - c.startMs) > toleranceMs) mismatches.push({cue: i + 1, expectedMs: expectedMs ?? null, actualMs: c.startMs});
    at += wordList(c.lines.join(' ')).length;
  });
  return {checked: cues.length, mismatches};
};
