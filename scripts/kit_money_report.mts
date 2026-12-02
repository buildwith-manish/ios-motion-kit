/**
 * Review stills and render timing for the money breakdown demo (Kit-Money-Demo[-Vertical]: the same data as a waterfall,
 * a donut and a stacked bar). Dev/CI only (needs a browser). Stills of every style (sample data: mid reveal and settled;
 * 2-part and 8-part data: settled), then seconds per frame for a 90-frame clip of each style at 1080p (scale 1) and 4K
 * (scale 2), with the 1080p budget checked.
 *   npx tsx scripts/kit_money_report.mts [--out=out/kit-money] [--budget=1.5]
 * Timing = wall time of renderMedia over the clip (software GL, 2 workers, h264, browser already open, after a warm-up),
 * so it includes encoding. Exit 1 on a failed still, exit 2 when 1080p is over budget.
 */
import {bundle} from '@remotion/bundler';
import {openBrowser, renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import {appendFileSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {moneyListEntries, moneyModel, moneyTimeline, MONEY_STYLES} from '../src/kit/scenes/money';
import {layoutSceneSequence} from '../src/kit/scenes/sequence';
import type {MoneyBreakdownSceneData} from '../src/kit/scenes/types';

const arg = (name: string, fallback: string): string => (process.argv.find((a) => a.startsWith(`--${name}=`)) ?? `--${name}=${fallback}`).slice(name.length + 3);
const out = path.resolve(arg('out', 'out/kit-money'));
const budget = Number(arg('budget', '1.5'));
mkdirSync(out, {recursive: true});

const STILL_AT = 0.85;
const CLIP_FRAMES = 90;
const IDS = ['Kit-Money-Demo', 'Kit-Money-Demo-Vertical'] as const;
const DATASETS = ['sample', 'two', 'eight'] as const;
const sample = JSON.parse(readFileSync('src/kit/scenes/moneySample.json', 'utf8'));
const scenesOf = (dataset: string): MoneyBreakdownSceneData[] =>
  MONEY_STYLES.map((style) => ({...sample[dataset], id: `money-${style}`, type: 'breakdown', duration: sample.duration, style}));

const serveUrl = await bundle({entryPoint: path.resolve('src/kit/scenes/entry.tsx'), publicDir: path.resolve('public')});
const browser = await openBrowser('chrome', {browserExecutable: null});
const failures: string[] = [];
const timings: {comp: string; style: string; scale: number; width: number; height: number; frames: number; secPerFrame: number}[] = [];

for (const id of IDS) {
  for (const dataset of DATASETS) {
    const inputProps = {dataset};
    const composition = await selectComposition({serveUrl, id, inputProps, puppeteerInstance: browser});
    for (const p of layoutSceneSequence(scenesOf(dataset)).placements) {
      const scene = p.scene as MoneyBreakdownSceneData;
      const tl = moneyTimeline(moneyListEntries(moneyModel(scene)).length);
      const marks = [{tag: 'done', t: (p.end - p.start) * STILL_AT, scale: 1}];
      if (dataset === 'sample') marks.push({tag: 'reveal', t: tl.items[Math.floor(tl.items.length / 2)] + 0.2, scale: 1}, {tag: '4k-done', t: (p.end - p.start) * STILL_AT, scale: 2});
      for (const m of marks) {
        const frame = Math.min(composition.durationInFrames - 1, Math.round((p.start + m.t) * composition.fps));
        const file = path.join(out, `${id}-${dataset}-${scene.style}-${m.tag}.png`);
        try {
          await renderStill({composition, serveUrl, inputProps, output: file, frame, scale: m.scale, puppeteerInstance: browser, logLevel: 'error'});
          console.log(`ok   still ${id} ${dataset} ${scene.style} ${m.tag} frame ${frame}`);
        } catch (e) {
          const msg = String((e as Error).message ?? e).split('\n').slice(0, 6).join(' | ');
          failures.push(`${id} ${dataset} ${scene.style} ${m.tag}: ${msg}`);
          console.log(`FAIL still ${id} ${dataset} ${scene.style} ${m.tag}: ${msg}`);
        }
      }
    }
  }

  // Timing (sample data): a 90-frame clip of each style, from the parts landing through the hero number rolling.
  const composition = await selectComposition({serveUrl, id, puppeteerInstance: browser});
  for (const p of layoutSceneSequence(scenesOf('sample')).placements) {
    const scene = p.scene as MoneyBreakdownSceneData;
    const tl = moneyTimeline(moneyListEntries(moneyModel(scene)).length);
    const from = Math.min(composition.durationInFrames - CLIP_FRAMES, Math.round((p.start + Math.max(0.8, tl.end + 0.3 - CLIP_FRAMES / composition.fps)) * composition.fps));
    for (const scale of [1, 2]) {
      const clip = async (range: [number, number]): Promise<number> => {
        const t0 = Date.now();
        await renderMedia({composition, serveUrl, codec: 'h264', outputLocation: path.join(out, 'timing.mp4'), frameRange: range, scale, concurrency: 2, crf: 20, puppeteerInstance: browser, logLevel: 'error'});
        return (Date.now() - t0) / 1000;
      };
      try {
        await clip([from, from + 9]); // warm-up
        const seconds = await clip([from, from + CLIP_FRAMES - 1]);
        timings.push({comp: id, style: scene.style, scale, width: composition.width * scale, height: composition.height * scale, frames: CLIP_FRAMES, secPerFrame: seconds / CLIP_FRAMES});
        console.log(`time ${id} ${scene.style} scale ${scale}: ${(seconds / CLIP_FRAMES).toFixed(2)} s/frame`);
      } catch (e) {
        failures.push(`${id} ${scene.style} timing scale ${scale}: ${String((e as Error).message ?? e).split('\n').slice(0, 4).join(' | ')}`);
      }
    }
  }
}
await browser.close({silent: true});

const over = timings.filter((t) => t.scale === 1 && t.secPerFrame > budget);
const lines = [
  '### money breakdown (Kit-Money) render timing',
  '| composition | style | size | frames | s/frame | budget |',
  '|---|---|---|---|---|---|',
  ...timings.map((t) => `| ${t.comp} | ${t.style} | ${t.width}x${t.height} | ${t.frames} | ${t.secPerFrame.toFixed(2)} | ${t.scale === 1 ? `${budget} s (${t.secPerFrame <= budget ? 'ok' : 'OVER'})` : 'report only'} |`),
  '',
  'Software GL, 2 workers, h264 incl. encode, after a warm-up; 90-frame clip per style (parts landing, the hero number rolling).',
];
writeFileSync(path.join(out, 'perf.md'), lines.join('\n') + '\n');
writeFileSync(path.join(out, 'perf.json'), JSON.stringify({budget, timings, failures}, null, 2));
console.log(lines.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
if (failures.length) { console.log(`\n${failures.length} failure(s):\n${failures.join('\n')}`); process.exit(1); }
if (over.length) { console.log(`::error::1080p over budget: ${over.map((t) => `${t.comp} ${t.style} ${t.secPerFrame.toFixed(2)} s/frame`).join(', ')}`); process.exit(2); }
