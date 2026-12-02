/**
 * Stills, render timing and loop seam for the glass-over-real-backdrops and loop demos. Dev/CI only (needs a browser).
 *   npx tsx scripts/kit_glass_loop_report.mts [--out=out/kit-glass-loop] [--before-root=<checkout of the older tree>] [--budget=1.5]
 * Stills (PNG): map and chart scenes AFTER (this tree) and BEFORE (--before-root: the pre-kit-glass-loop commit with
 * glassBackdropsEntry.tsx + GlassBackdropsDemo.tsx copied in), landscape and vertical. The loop scene's frame 0 and last frame
 * are rendered and compared (pixelmatch) against the step between the last two frames, so the seam is judged on real pixels.
 * Timing: wall time of renderMedia over a 60-frame clip (software GL, 2 workers, h264 incl. encode, after a warm-up).
 * Exit 1 on a failed still / timing, exit 2 when 1080p is over budget. Nothing here says a look is better: look at the stills.
 */
import {bundle} from '@remotion/bundler';
import {openBrowser, renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import {appendFileSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import pixelmatch from 'pixelmatch';
import {PNG} from 'pngjs';

const arg = (name: string, fallback: string): string => (process.argv.find((a) => a.startsWith(`--${name}=`)) ?? `--${name}=${fallback}`).slice(name.length + 3);
const out = path.resolve(arg('out', 'out/kit-glass-loop'));
const beforeRoot = arg('before-root', '');
const budget = Number(arg('budget', '1.5'));
mkdirSync(out, {recursive: true});

const failures: string[] = [];
const browser = await openBrowser('chrome', {browserExecutable: null, chromiumOptions: {gl: 'swangle'}});
const chromiumOptions = {gl: 'swangle' as const};
const SLOT = 90, LOOP_FROM = 180, LOOP_FRAMES = 300; // 3 s map, 3 s chart, 10 s loop at 30 fps
const SHAPES = ['', '-Vertical'];

const stills = async (root: string, entry: string, prefix: string, compBase: string, frames: Record<string, number>) => {
  const serveUrl = await bundle({entryPoint: path.join(root, entry), publicDir: path.join(root, 'public')});
  for (const shape of SHAPES) {
    const id = `${compBase}${shape}`;
    const composition = await selectComposition({serveUrl, id, puppeteerInstance: browser, chromiumOptions});
    for (const [tag, frame] of Object.entries(frames)) {
      const file = path.join(out, `${prefix}-${id}-${tag}.png`);
      try { await renderStill({composition, serveUrl, output: file, frame, puppeteerInstance: browser, chromiumOptions, imageFormat: 'png', overwrite: true, logLevel: 'error'}); console.log(`ok   ${file}`); }
      catch (e) { failures.push(`${prefix} ${id} ${tag}: ${String((e as Error).message ?? e).split('\n').slice(0, 4).join(' | ')}`); }
    }
  }
  return serveUrl;
};

// AFTER: this tree. Map (frame 45) and chart (frame 135) of the backdrops demo, plus the loop demo.
await stills(process.cwd(), 'src/kit/demo/glassBackdropsEntry.tsx', 'after', 'Kit-GlassBackdrops-Demo', {map: SLOT / 2, chart: SLOT + SLOT / 2});
// BEFORE: the older tree, if given.
if (beforeRoot) await stills(path.resolve(beforeRoot), 'src/kit/demo/glassBackdropsEntry.tsx', 'before', 'Kit-GlassBackdrops-Demo', {map: SLOT / 2, chart: SLOT + SLOT / 2});

const loopEntry = path.resolve('src/kit/demo/glassLoopEntry.tsx');
const loopUrl = await bundle({entryPoint: loopEntry, publicDir: path.resolve('public')});
const seams: Record<string, unknown> = {};
const timings: {comp: string; part: string; frames: number; secPerFrame: number}[] = [];
const png = (f: string) => PNG.sync.read(readFileSync(f));
const diff = (a: string, b: string): number => { const A = png(a), B = png(b); return pixelmatch(A.data, B.data, undefined, A.width, A.height, {threshold: 0.02}) / (A.width * A.height); };

for (const shape of SHAPES) {
  const id = `Kit-GlassLoop-Demo${shape}`;
  const composition = await selectComposition({serveUrl: loopUrl, id, puppeteerInstance: browser, chromiumOptions});
  const f = (tag: string) => path.join(out, `loop-${id}-${tag}.png`);
  const at: Record<string, number> = {first: LOOP_FROM, second: LOOP_FROM + 1, 'last-1': composition.durationInFrames - 2, last: composition.durationInFrames - 1, mid: LOOP_FROM + 150};
  try {
    for (const [tag, frame] of Object.entries(at)) await renderStill({composition, serveUrl: loopUrl, output: f(tag), frame, puppeteerInstance: browser, chromiumOptions, imageFormat: 'png', overwrite: true, logLevel: 'error'});
    // seam = last -> first; typical step = last-1 -> last and first -> second. Fraction of pixels that differ.
    const seam = diff(f('last'), f('first')), stepEnd = diff(f('last-1'), f('last')), stepStart = diff(f('first'), f('second'));
    seams[id] = {seamPixelFraction: seam, stepEndPixelFraction: stepEnd, stepStartPixelFraction: stepStart, seamWithinTypicalStep: seam <= Math.max(stepEnd, stepStart) * 1.5 + 1e-4};
  } catch (e) { failures.push(`${id} loop stills: ${String((e as Error).message ?? e).split('\n').slice(0, 4).join(' | ')}`); }

  for (const [part, from] of [['map', 0], ['loop', LOOP_FROM]] as const) {
    const clip = async (range: [number, number]) => { const t0 = Date.now(); await renderMedia({composition, serveUrl: loopUrl, codec: 'h264', outputLocation: path.join(out, 'timing.mp4'), frameRange: range, concurrency: 2, crf: 20, puppeteerInstance: browser, chromiumOptions, logLevel: 'error'}); return (Date.now() - t0) / 1000; };
    try { await clip([from, from + 9]); const s = await clip([from, from + 59]); timings.push({comp: id, part, frames: 60, secPerFrame: s / 60}); console.log(`time ${id} ${part}: ${(s / 60).toFixed(2)} s/frame`); }
    catch (e) { failures.push(`${id} timing ${part}: ${String((e as Error).message ?? e).split('\n').slice(0, 4).join(' | ')}`); }
  }
}
await browser.close({silent: true});

const over = timings.filter((t) => t.secPerFrame > budget);
const lines = [
  '### glass loop demo render timing (1080p-class canvas, scale 1)',
  '| composition | part | frames | s/frame | budget |', '|---|---|---|---|---|',
  ...timings.map((t) => `| ${t.comp} | ${t.part} | ${t.frames} | ${t.secPerFrame.toFixed(2)} | ${budget} s (${t.secPerFrame <= budget ? 'ok' : 'OVER'}) |`),
  '', 'Software GL (swangle), 2 workers, h264 incl. encode, after a warm-up. Vertical is 1080x1920.',
  '', '### loop seam on rendered pixels (fraction of pixels that differ)',
  ...Object.entries(seams).map(([k, v]) => `- ${k}: ${JSON.stringify(v)}`),
];
writeFileSync(path.join(out, 'perf.md'), lines.join('\n') + '\n');
writeFileSync(path.join(out, 'perf.json'), JSON.stringify({budget, timings, seams, failures}, null, 2));
console.log(lines.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
if (failures.length) { console.log(`\n${failures.length} failure(s):\n${failures.join('\n')}`); process.exit(1); }
if (over.length) { console.log(`::error::over budget: ${over.map((t) => `${t.comp} ${t.part} ${t.secPerFrame.toFixed(2)}`).join(', ')}`); process.exit(2); }
