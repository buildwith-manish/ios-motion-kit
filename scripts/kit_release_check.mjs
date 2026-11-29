// One command: is this video ready to publish? Needs Chromium + ffmpeg (CI job `release-check`).
//   npm run kit:release-check -- --project <video.project.json> [--master <file>] [--out out/release]
// Beside the project: release.config.json {"comp", "entry", "master"?} (paths relative to that folder), data.manifest.json,
// video.config.json (cuesFile, script, dataFile). Writes <out>/release-check.{md,json} + logs. Exit 0 ready, 1 not ready, 2 could not start.
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {fromBudget, fromContrast, fromExit, fromFindings, fromLoudness, markdown, MASTER_TARGET, summarize} from './kit_release_check_lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const die = (msg) => { console.error(`could not run: ${msg}`); process.exit(2); };
const opts = {};
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i += 2) {
  if (!['--project', '--master', '--out'].includes(argv[i]) || !argv[i + 1]) die('usage: npm run kit:release-check -- --project <file> [--master <file>] [--out <dir>]');
  opts[argv[i].slice(2)] = argv[i + 1];
}
if (!opts.project) die('--project <file> is required');
const readJson = (file) => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch (e) { return die(`${file}: ${e.message}`); } };
const project = path.resolve(opts.project);
readJson(project);
const root = path.dirname(project);
const config = readJson(path.join(root, 'release.config.json'));
if (!config.comp || String(config.comp).includes(',') || !config.entry) die('release.config.json needs "comp" (one composition id) and "entry"');
const entry = path.resolve(root, config.entry);
const master = opts.master ? path.resolve(opts.master) : config.master ? path.resolve(root, config.master) : undefined;
const out = path.resolve(opts.out ?? 'out/release');
// Old reports must never count as evidence for this run.
for (const d of ['qa', 'logs']) rmSync(path.join(out, d), {recursive: true, force: true});
mkdirSync(path.join(out, 'logs'), {recursive: true});

const run = (name, script, args, interpreter = process.execPath) => {
  console.log(`running ${name} ...`);
  const r = spawnSync(interpreter, [path.join(here, script), ...args], {encoding: 'utf8', maxBuffer: 1 << 27});
  const output = `${r.stdout ?? ''}${r.stderr ?? ''}${r.error?.message ?? ''}`;
  writeFileSync(path.join(out, 'logs', `${name}.log`), output);
  return {status: r.status, output};
};
/** Runs a report-writing script and judges its JSON; exit codes other than 0 / 1 mean it could not run. */
const report = (name, script, args, json) => {
  const dir = path.join(out, 'qa', name);
  const r = run(name, script, [...args, '--out', dir]);
  const file = path.join(dir, json);
  return {r, data: (r.status === 0 || r.status === 1) && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : undefined};
};
const explain = (verdict, r) => (verdict.ok || !r.status ? verdict : {...verdict, detail: `${verdict.detail} (exit ${r.status}, see logs)`});

const results = {};
results['cues-check'] = fromExit(run('cues-check', 'pipeline/cues_check.mjs', ['--root', root]));
results['data-check'] = fromExit(run('data-check', 'kit_data_check.mjs', ['--root', root]));
results['figures-check'] = fromExit(run('figures-check', 'pipeline/figures_check.mjs', ['--root', root]));

const sampled = ['--comp', config.comp, '--entry', entry, '--no-images', '--no-fail'];
const lint = report('layout-lint', 'kit_layout_lint.mjs', [...sampled, '--strict'], 'layout-lint.json');
results['scene-budget'] = explain(fromBudget(lint.data), lint.r);
results['layout-lint'] = explain(fromFindings(lint.data), lint.r);
const contrast = report('contrast', 'kit_contrast_check.mjs', sampled, 'contrast.json');
results.contrast = explain(fromContrast(contrast.data), contrast.r);
const safe = report('safe-area', 'kit_safe_area_check.mjs', sampled, 'safe-area.json');
results['safe-area'] = explain(fromFindings(safe.data), safe.r);

if (!master || !existsSync(master)) {
  results.loudness = {ok: false, detail: master ? `master not found: ${master}` : 'no master: set "master" in release.config.json or pass --master'};
} else {
  const loud = report('loudness', 'kit_loudness.mjs', [master, '--target', String(MASTER_TARGET.integrated), '--true-peak', String(MASTER_TARGET.truePeak)], 'loudness.json');
  results.loudness = explain(fromLoudness(loud.data), loud.r);
}
results.banding = fromExit(run('banding', 'kit_banding_check.mjs', ['--out', path.join(out, 'qa', 'banding'), '--enforce']));

const summary = summarize(results);
const title = `Project \`${path.relative(process.cwd(), project)}\`, composition \`${config.comp}\``;
writeFileSync(path.join(out, 'release-check.json'), JSON.stringify({generatedAt: new Date().toISOString(), project: path.relative(process.cwd(), project), comp: config.comp, ...summary}, null, 2));
const md = markdown(summary, title);
writeFileSync(path.join(out, 'release-check.md'), md);
const width = Math.max(...summary.rows.map((r) => r.check.length));
console.log(`\n${'check'.padEnd(width)}  result  detail\n${summary.rows.map((r) => `${r.check.padEnd(width)}  ${r.ok ? 'PASS  ' : 'FAIL  '}  ${String(r.detail).slice(0, 160)}`).join('\n')}\n\n${summary.ready ? 'READY to publish' : 'NOT READY to publish'}`);
if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, md, {flag: 'a'});
if (process.env.GITHUB_ACTIONS) for (const r of summary.rows) console.log(`::${r.ok ? 'notice' : 'error'} title=release-check ${r.check}::${String(r.detail).replace(/\n/g, ' ').slice(0, 400)}`);
// CI artifacts are not always downloadable: echo the logs behind every failure.
for (const r of summary.rows.filter((x) => !x.ok)) {
  const name = r.check === 'scene-budget' ? 'layout-lint' : r.check;
  const log = path.join(out, 'logs', `${name}.log`);
  if (existsSync(log)) console.log(`\n--- ${r.check} log ---\n${readFileSync(log, 'utf8').split('\n').slice(-40).join('\n')}`);
}
process.exit(summary.ready ? 0 : 1);
