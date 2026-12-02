#!/usr/bin/env node
// Loop check: does the last frame of a clip (usually a vertical Short) lead into its first frame without a visible jump?
// Run from the root of a video repo, AFTER the render is decided (it renders three stills per composition itself):
//   node kit/scripts/loop_check.mjs [--config loop.config.json] [--id <composition>] [--out out/loop-check] [--entry src/index.ts]
// For every selected composition it renders the FIRST frame, the LAST frame and the frame one step before the last with the repo's own Remotion
// (`remotion compositions` to learn size and length, `remotion still` for the frames), compares them and writes
//   <out>/loop_report.json            the result of every composition
//   <out>/<id>_loop.png               first | last | difference, differing regions outlined
//   <out>/frames/<id>/{first,prev,last}.png
// On a failure it prints where the picture does not match (top, middle, bottom, left, right) and the loop-safe periods for that duration.
// Standalone: Node built-ins and scripts/loop_check_lib.mjs + loop_check_png.mjs. It imports nothing from src/kit and changes no composition.
// Exit codes: 0 ok (or disabled / nothing to check), 1 a loop is above the threshold or a frame could not be rendered, 2 bad usage or invalid config.
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {DEFAULTS, compareFrames, exceedsThreshold, loopPeriodsWithin, regionNames} from './loop_check_lib.mjs';
import {composeRow, decodePng, diffPanel, downscale, encodePng, outlineRegions} from './loop_check_png.mjs';

const USAGE = `usage: node kit/scripts/loop_check.mjs [options]
  --config <file>   settings (default loop.config.json; every setting is optional and the file may be missing)
  --id <comp>       check only this composition (any size; beats the config lists)
  --out <folder>    where loop_report.json and the images go (default out/loop-check)
  --entry <file>    Remotion entry file (default src/index.ts)
settings (loop.config.json): enabled (true), threshold (% of pixels, 0.5), compositions ([] = every composition taller than wide), skip ([]), frameTolerance (0), pixelThreshold (8)`;

const VALUE_FLAGS = new Set(['config', 'id', 'out', 'entry']);
const BOOL_FLAGS = new Set(['help']);
class UsageError extends Error {}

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
      if (v === undefined || (eq < 0 && v.startsWith('--')) || v === '') throw new UsageError(`--${name} needs a value`);
      args[name] = v;
    } else throw new UsageError(`unknown option --${name}`);
  }
  return args;
};

// ---------------------------------------------------------------- config

export const CONFIG_DEFAULTS = Object.freeze({enabled: true, threshold: DEFAULTS.thresholdPercent, compositions: [], skip: [], frameTolerance: 0, pixelThreshold: DEFAULTS.pixelThreshold});

const editDistance = (a, b) => {
  const d = Array.from({length: a.length + 1}, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
};
const show = (v) => (typeof v === 'string' ? JSON.stringify(v) : Array.isArray(v) || (v && typeof v === 'object') ? JSON.stringify(v) : String(v));

/** Check a parsed config object. Returns {config (defaults filled in), errors: [message]}; every problem is reported, not only the first. `file` is only used in the messages. */
export const validateConfig = (raw, file = 'loop.config.json') => {
  const errors = [];
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return {config: {...CONFIG_DEFAULTS}, errors: [`${file}: must be a JSON object like {"threshold": 0.5}, got ${Array.isArray(raw) ? 'an array' : raw === null ? 'null' : typeof raw}`]};
  const known = Object.keys(CONFIG_DEFAULTS);
  for (const key of Object.keys(raw)) {
    if (known.includes(key)) continue;
    const near = known.map((k) => [k, editDistance(key.toLowerCase(), k.toLowerCase())]).sort((a, b) => a[1] - b[1])[0];
    errors.push(`${file}: unknown setting "${key}"${near && near[1] <= 3 ? ` (did you mean "${near[0]}"?)` : ''}; known settings: ${known.join(', ')}`);
  }
  const config = {...CONFIG_DEFAULTS, compositions: [], skip: []};
  const num = (key, ok, what) => {
    if (!(key in raw)) return;
    const v = raw[key];
    if (typeof v !== 'number' || !Number.isFinite(v) || !ok(v)) errors.push(`${file}: "${key}" must be ${what}, got ${show(v)}`);
    else config[key] = v;
  };
  if ('enabled' in raw) { if (typeof raw.enabled !== 'boolean') errors.push(`${file}: "enabled" must be true or false, got ${show(raw.enabled)}`); else config.enabled = raw.enabled; }
  num('threshold', (v) => v >= 0 && v <= 100, 'a number from 0 to 100 (the percentage of pixels that may differ)');
  num('frameTolerance', (v) => v >= 0, 'a number of frames >= 0');
  num('pixelThreshold', (v) => Number.isInteger(v) && v >= 0 && v <= 255, 'a whole number from 0 to 255 (how far one colour channel may move before a pixel counts as different)');
  for (const key of ['compositions', 'skip']) {
    if (!(key in raw)) continue;
    const v = raw[key];
    if (!Array.isArray(v)) { errors.push(`${file}: "${key}" must be a list of composition ids like ["Short-1"], got ${show(v)}`); continue; }
    const bad = v.filter((x) => typeof x !== 'string' || !x.trim());
    if (bad.length) { errors.push(`${file}: "${key}" must only hold non-empty composition id strings, got ${show(bad[0])}`); continue; }
    config[key] = [...new Set(v.map((x) => x.trim()))];
  }
  return {config, errors};
};

// ---------------------------------------------------------------- compositions

const stripAnsi = (s) => s.replace(/\u001b\[[0-9;]*[A-Za-z]/g, '');

/** Parse the table `remotion compositions <entry>` prints: `<id>  <fps>  <w>x<h>  <frames> (<s> sec)` or `<id>  <w>x<h>  Still`. */
export const parseCompositions = (text) => {
  const out = [];
  for (const line of stripAnsi(text).split(/\r?\n/)) {
    const m = /^(\S+)\s+(?:(\d+(?:\.\d+)?)\s+)?(\d+)x(\d+)\s+(?:Still|(\d+)\s+\()/.exec(line.trim());
    if (!m) continue;
    const isStill = !m[5];
    if (!isStill && !m[2]) continue;
    out.push({id: m[1], fps: isStill ? 0 : Number(m[2]), width: Number(m[3]), height: Number(m[4]), durationInFrames: isStill ? 1 : Number(m[5])});
  }
  return out;
};

/**
 * Which compositions to check. `--id` wins (any size). Otherwise the config list (every id must exist), otherwise every composition taller than wide; `skip` is removed from the last two.
 * A still (1 frame) has no loop and is skipped. Returns {selected, skipped: [{id, reason}], errors}.
 */
export const selectCompositions = (all, {config, id}) => {
  const errors = [];
  const skipped = [];
  const byId = new Map(all.map((c) => [c.id, c]));
  const available = all.map((c) => c.id).join(', ') || 'none';
  let candidates;
  if (id) {
    if (!byId.has(id)) { errors.push(`--id ${id}: no such composition; the entry file has: ${available}`); return {selected: [], skipped, errors}; }
    candidates = [byId.get(id)];
  } else if (config.compositions.length) {
    for (const want of config.compositions) if (!byId.has(want)) errors.push(`loop.config.json: composition "${want}" in "compositions" does not exist; the entry file has: ${available}`);
    if (errors.length) return {selected: [], skipped, errors};
    candidates = config.compositions.map((w) => byId.get(w));
  } else {
    candidates = [];
    for (const c of all) { if (c.height > c.width) candidates.push(c); else skipped.push({id: c.id, reason: `not vertical (${c.width}x${c.height})`}); }
  }
  const selected = [];
  for (const c of candidates) {
    if (!id && config.skip.includes(c.id)) skipped.push({id: c.id, reason: 'in "skip" of the config'});
    else if (c.durationInFrames < 2) skipped.push({id: c.id, reason: 'a still (1 frame) has no loop'});
    else selected.push(c);
  }
  return {selected, skipped, errors};
};

// ---------------------------------------------------------------- remotion

/** The command that runs the repo's Remotion: `npx --no-install remotion`, or LOOP_CHECK_REMOTION (a JSON array, or words separated by spaces; used by the tests). */
export const remotionCommand = (env = process.env) => {
  const v = env.LOOP_CHECK_REMOTION?.trim();
  if (v) { if (v.startsWith('[')) return JSON.parse(v); return v.split(/\s+/); }
  return [process.platform === 'win32' ? 'npx.cmd' : 'npx', '--no-install', 'remotion'];
};

const tail = (text, n = 12) => stripAnsi(text).trim().split(/\r?\n/).slice(-n).join('\n');
const exec = (cmd, args, cwd, env) => spawnSync(cmd[0], [...cmd.slice(1), ...args], {cwd, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 20 * 60 * 1000});

// ---------------------------------------------------------------- output helpers

const fmtPct = (p) => (p === 0 ? '0%' : p < 0.01 ? '<0.01%' : p < 10 ? `${p.toFixed(2)}%` : `${p.toFixed(1)}%`);
const fmtSec = (s) => `${Number(s.toFixed(3))}`;
const fmtPeriods = (periods, max = 16) => (periods.length <= max ? periods.map(fmtSec).join(', ') : `${periods.slice(0, max).map(fmtSec).join(', ')}, ... (${periods.length - max} more, all in loop_report.json)`);
const safeName = (id) => id.replace(/[^\p{L}\p{N}_-]/gu, '_');
const rel = (cwd, p) => path.relative(cwd, p) || '.';
const log = (m) => console.log(`loop: ${m}`);
const logErr = (m) => console.error(`loop: ${m}`);

/** Describe one comparison for the report. */
const describeCompare = (cmp, thresholdPercent) => ({
  percent: cmp.diffPercent, diffPixels: cmp.diffPixels, totalPixels: cmp.totalPixels, maxChannelDelta: cmp.maxDelta,
  aboveThreshold: exceedsThreshold(cmp.diffPercent, thresholdPercent),
  grid: cmp.grid, bounds: cmp.bounds,
  regions: cmp.regions.map((r) => ({col: r.col, row: r.row, x: r.x, y: r.y, width: r.width, height: r.height, diffPixels: r.diffPixels, percentOfCell: r.percent})),
  bands: cmp.bands,
});

// ---------------------------------------------------------------- main

export const run = (argv, {cwd = process.cwd(), env = process.env} = {}) => {
  try {
    const args = parseArgs(argv);
    if (args.help) { console.log(USAGE); return 0; }

    // config: a missing default file means defaults; a named file that is missing is an error
    const configPath = path.resolve(cwd, args.config ?? 'loop.config.json');
    const configName = args.config ?? 'loop.config.json';
    let raw = {};
    if (existsSync(configPath)) {
      let text;
      try { text = readFileSync(configPath, 'utf8'); } catch (e) { throw new UsageError(`${configName} cannot be read: ${e.message}`); }
      if (text.trim()) { try { raw = JSON.parse(text); } catch (e) { throw new UsageError(`${configName} is not valid JSON: ${e.message}`); } }
    } else if (args.config) throw new UsageError(`${configName} does not exist`);
    const {config, errors: configErrors} = validateConfig(raw, configName);
    if (configErrors.length) { for (const e of configErrors) logErr(`ERROR ${e}`); return 2; }
    if (!config.enabled) { log(`disabled ("enabled": false in ${configName}); nothing checked`); return 0; }

    const entry = args.entry ?? 'src/index.ts';
    if (!existsSync(path.resolve(cwd, entry))) throw new UsageError(`entry file ${entry} does not exist (run from the root of the video repo, or pass --entry)`);
    const outDir = path.resolve(cwd, args.out ?? 'out/loop-check');
    const remotion = remotionCommand(env);

    // 1. what is there
    const listed = exec(remotion, ['compositions', entry], cwd, env);
    if (listed.error || listed.status !== 0) { logErr(`ERROR "remotion compositions ${entry}" failed${listed.error ? `: ${listed.error.message}` : ` (exit ${listed.status})`}\n${tail(`${listed.stdout ?? ''}\n${listed.stderr ?? ''}`)}`); return 1; }
    const all = parseCompositions(listed.stdout);
    if (!all.length) { logErr(`ERROR no compositions found in the output of "remotion compositions ${entry}":\n${tail(listed.stdout)}`); return 1; }
    const {selected, skipped, errors: selectErrors} = selectCompositions(all, {config, id: args.id});
    if (selectErrors.length) { for (const e of selectErrors) logErr(`ERROR ${e}`); return 2; }
    if (!selected.length && args.id) { logErr(`ERROR --id ${args.id}: ${skipped[0]?.reason ?? 'cannot be checked'}`); return 2; }
    if (!selected.length) {
      log(`nothing to check: ${all.length} composition(s), none is vertical and selected${skipped.length ? ` (${skipped.map((s) => `${s.id}: ${s.reason}`).join('; ')})` : ''}. Set "compositions" in ${configName} to check others.`);
      return 0;
    }

    mkdirSync(outDir, {recursive: true});
    const results = [];
    for (const comp of selected) {
      const n = comp.durationInFrames;
      const duration = n / comp.fps;
      const base = {id: comp.id, width: comp.width, height: comp.height, fps: comp.fps, durationInFrames: n, durationSeconds: duration};
      const periods = loopPeriodsWithin(n, comp.fps, config.frameTolerance);
      const dir = path.join(outDir, 'frames', safeName(comp.id));
      const frameFiles = {first: 0, prev: Math.max(0, n - 2), last: n - 1};
      try {
        // 2. render the frames (three stills; with 2 frames prev is the first frame)
        mkdirSync(dir, {recursive: true});
        const files = {};
        const done = new Map();
        for (const [name, frame] of Object.entries(frameFiles)) {
          if (done.has(frame)) { files[name] = done.get(frame); continue; }
          const file = path.join(dir, `${name}.png`);
          rmSync(file, {force: true});
          const r = exec(remotion, ['still', entry, comp.id, file, `--frame=${frame}`, '--image-format=png', '--log=error'], cwd, env);
          if (r.error || r.status !== 0 || !existsSync(file)) throw new Error(`"remotion still" for frame ${frame} failed${r.error ? `: ${r.error.message}` : r.status !== 0 ? ` (exit ${r.status})` : ': no file written'}\n${tail(`${r.stdout ?? ''}\n${r.stderr ?? ''}`)}`);
          files[name] = file; done.set(frame, file);
        }
        // 3. compare
        const first = decodePng(readFileSync(files.first));
        const last = decodePng(readFileSync(files.last));
        const prev = decodePng(readFileSync(files.prev));
        const opts = {threshold: config.pixelThreshold};
        const loopCmp = compareFrames(last, first, opts); // the step the loop takes: last frame -> first frame
        const stepCmp = compareFrames(prev, last, opts); // an ordinary step: one before last -> last
        const loop = describeCompare(loopCmp, config.threshold);
        const step = describeCompare(stepCmp, config.threshold);
        const names = regionNames(loopCmp.bands);
        const notes = [];
        if (loop.aboveThreshold && step.percent > 0 && loop.percent <= step.percent * 1.25) notes.push(`the step into the last frame (${fmtPct(step.percent)}) is about as large as the jump back to the first frame (${fmtPct(loop.percent)}): the clip already changes this much from frame to frame at its end, so this may be fast motion or a glitch in the last frame rather than a cut at the join; look at the image`);
        if (loop.diffPixels === 0 && step.aboveThreshold) notes.push('the last frame is identical to the first: the loop shows this picture for two frames in a row (a stutter); end the clip one frame earlier');
        // 4. the picture
        const factor = Math.max(1, Math.ceil(first.width / 540));
        const regionBoxes = loopCmp.regions;
        const panels = [
          {label: 'FIRST', img: outlineRegions(downscale(first, factor), regionBoxes, {factor})},
          {label: 'LAST', img: outlineRegions(downscale(last, factor), regionBoxes, {factor})},
          {label: 'DIFF', img: outlineRegions(diffPanel(last, first, {threshold: config.pixelThreshold, factor}), regionBoxes, {factor})},
        ];
        const imageFile = path.join(outDir, `${safeName(comp.id)}_loop.png`);
        writeFileSync(imageFile, encodePng(composeRow(panels)));
        const fail = loop.aboveThreshold;
        const result = {...base, status: fail ? 'fail' : 'pass', thresholdPercent: config.threshold, loop, step, region: names, loopSafePeriods: periods, notes,
          frames: {first: 0, prev: frameFiles.prev, last: n - 1}, images: {comparison: rel(outDir, imageFile), first: rel(outDir, files.first), prev: rel(outDir, files.prev), last: rel(outDir, files.last)}};
        results.push(result);
        // 5. say it
        const head = `${comp.id} (${comp.width}x${comp.height}, ${fmtSec(duration)} s, ${n} frames at ${comp.fps} fps)`;
        if (!fail) log(`PASS ${head}: the last frame differs from the first in ${fmtPct(loop.percent)} of the pixels (limit ${fmtPct(config.threshold)})`);
        else {
          logErr(`FAIL ${head}: the last frame (${n - 1}) differs from the first frame (0) in ${fmtPct(loop.percent)} of the pixels (limit ${fmtPct(config.threshold)})`);
          logErr(`  region that does not match: ${names.map((r) => `${r.name} (${Math.round(r.share * 100)}% of the changed pixels)`).join(', ') || 'unknown'}`);
          const worst = loopCmp.regions[0];
          if (worst) logErr(`  worst spot: x ${worst.x}-${worst.x + worst.width - 1}, y ${worst.y}-${worst.y + worst.height - 1} (${fmtPct(worst.percent)} of that cell); ${loopCmp.regions.length} cell(s) of the ${loopCmp.grid.cols}x${loopCmp.grid.rows} grid differ`);
          logErr(`  one ordinary step (frame ${frameFiles.prev} to ${n - 1}) changes ${fmtPct(step.percent)}`);
          logErr(`  loop-safe periods for ${fmtSec(duration)} s${config.frameTolerance ? ` (within ${config.frameTolerance} frame(s))` : ''}: ${fmtPeriods(periods)}${periods.length === 1 ? ' (only the whole clip: no shorter repeating motion fits)' : ''}`);
          logErr(`  image: ${rel(cwd, imageFile)}`);
        }
        for (const note of notes) (fail ? logErr : log)(`${fail ? '  ' : ''}note ${comp.id}: ${note}`);
      } catch (e) {
        results.push({...base, status: 'error', error: e.message, loopSafePeriods: periods});
        logErr(`ERROR ${comp.id}: ${e.message}`);
      }
    }

    // 6. the report
    const count = (s) => results.filter((r) => r.status === s).length;
    const summary = {checked: results.length, passed: count('pass'), failed: count('fail'), errors: count('error'), skipped: skipped.length};
    const report = {tool: 'loop_check', generatedAt: new Date().toISOString(), entry, thresholdPercent: config.threshold, pixelThreshold: config.pixelThreshold, frameTolerance: config.frameTolerance, summary, results, skipped};
    writeFileSync(path.join(outDir, 'loop_report.json'), `${JSON.stringify(report, null, 2)}\n`);
    const bad = summary.failed + summary.errors;
    (bad ? logErr : log)(`${summary.checked} checked, ${summary.passed} passed, ${summary.failed} failed${summary.errors ? `, ${summary.errors} could not be checked` : ''}${skipped.length ? `, ${skipped.length} skipped` : ''}; report: ${rel(cwd, path.join(outDir, 'loop_report.json'))}`);
    return bad ? 1 : 0;
  } catch (e) {
    if (e instanceof UsageError) { logErr(`ERROR ${e.message}\n${USAGE}`); return 2; }
    throw e;
  }
};

// Run only as a script, also when kit/ is reached through a symlink (import.meta.url is the real path, argv[1] may not be).
const isMain = (() => { try { return Boolean(process.argv[1]) && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href; } catch { return false; } })();
if (isMain) process.exit(run(process.argv.slice(2)));
