// Motion blur cost in software GL: fast-move stills rendered with blur off vs on. Report only; exits 0.
// net of the glass-free scene) in the log and $GITHUB_STEP_SUMMARY. Always exits 0 (a report, not a gate); warns above target.
//   node scripts/kit_blur_perf.mjs [--entry src/kit/demo/entry.tsx] [--reps 3] [--target 1.3]
import {appendFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {renderStill, selectComposition} from '@remotion/renderer';
import {ensureDir, getBundle, openRemotionBrowser, parseArgs} from './kit_qa_common.mjs';

const args = parseArgs({entry: 'string', reps: 'string', target: 'string', out: 'string'}, 'node scripts/kit_blur_perf.mjs [--entry file] [--reps n] [--target ratio] [--out dir]');
const reps = Number(args.reps ?? 3);
const target = Number(args.target ?? 2);
const out = ensureDir(args.out ?? 'out/blur-perf');
const FRAMES = [40, 50, 60, 140, 155, 170, 180, 190]; // camera pan and push transition peaks
const IDS = {off: 'Kit-MotionBlur-Perf-Off', on: 'Kit-MotionBlur-Perf-On'};

const serveUrl = await getBundle({entry: args.entry ?? 'src/kit/demo/blurEntry.tsx'});
const puppeteerInstance = await openRemotionBrowser();
const comps = {};
for (const [k, id] of Object.entries(IDS)) comps[k] = await selectComposition({serveUrl, id, puppeteerInstance, logLevel: 'error'});
const still = async (k, frame) => {
  const t0 = performance.now();
  await renderStill({composition: comps[k], serveUrl, output: path.join(out, `${k}.jpg`), frame, imageFormat: 'jpeg', jpegQuality: 90, puppeteerInstance, logLevel: 'error'});
  return performance.now() - t0;
};
for (const k of Object.keys(IDS)) await still(k, 0); // warm-up
const samples = {off: [], on: []};
for (let r = 0; r < reps; r++) {
  for (const f of FRAMES) {
    for (const k of r % 2 ? ['on', 'off'] : ['off', 'on']) samples[k].push(await still(k, f));
  }
}
await puppeteerInstance.close({silent: true});
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const ms = {off: median(samples.off), on: median(samples.on)};
const res = {frames: FRAMES.length, reps, ms, ratio: ms.on / ms.off, extra_ms: ms.on - ms.off, target};
writeFileSync(path.join(out, 'perf.json'), JSON.stringify(res, null, 2));
const f1 = (n) => n.toFixed(1);
const lines = ['### Motion blur perf (software GL, 1080p60, fast-move frames)', '| blur | ms/frame (median) |', '|---|---|', `| off | ${f1(ms.off)} |`, `| on | ${f1(ms.on)} |`, '', `on/off ${res.ratio.toFixed(2)}x, +${f1(res.extra_ms)} ms (target <= ${target}x)`];
console.log(lines.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
console.log(`::notice title=blur-perf::off=${f1(ms.off)}ms on=${f1(ms.on)}ms ratio=${res.ratio.toFixed(2)}x extra=${f1(res.extra_ms)}ms`);
if (res.ratio > target) console.log(`::warning::motion blur cost ${res.ratio.toFixed(2)}x exceeds target ${target}x`);
