/**
 * Review stills and render timing for the ranked countdown demo (Kit-Rank-Demo-10 / -5, landscape and vertical).
 * Dev/CI only (needs a browser). Stills per composition: mid countdown, the #1 landing, settled (and settled at 4K),
 * then seconds per frame for a 90-frame clip around the #1 hero moment at 1080p (scale 1) and 4K (scale 2), 1080p budget checked.
 *   npx tsx scripts/kit_rank_report.mts [--out=out/kit-rank] [--budget=1.5]
 * Timing = wall time of renderMedia over the clip (software GL, 2 workers, h264, browser already open, after a warm-up),
 * so it includes encoding. Exit 1 on a failed still, exit 2 when 1080p is over budget.
 */
import {bundle} from '@remotion/bundler';
import {openBrowser, renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import {appendFileSync, mkdirSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {RANK_STILL_AT, rankDemoScenes, type RankDataset} from '../src/kit/scenes/RankDemo';
import {rankTimeline, resolveRankReveal} from '../src/kit/scenes/rankReveal';
import {layoutSceneSequence} from '../src/kit/scenes/sequence';
import type {RankingSceneData} from '../src/kit/scenes/types';

const arg = (name: string, fallback: string): string => (process.argv.find((a) => a.startsWith(`--${name}=`)) ?? `--${name}=${fallback}`).slice(name.length + 3);
const out = path.resolve(arg('out', 'out/kit-rank'));
const budget = Number(arg('budget', '1.5'));
mkdirSync(out, {recursive: true});

const CLIP_FRAMES = 90;
const COMPS: {id: string; dataset: RankDataset}[] = [
  {id: 'Kit-Rank-Demo-10', dataset: 'ten'},
  {id: 'Kit-Rank-Demo-5', dataset: 'five'},
  {id: 'Kit-Rank-Demo-10-Vertical', dataset: 'ten'},
  {id: 'Kit-Rank-Demo-5-Vertical', dataset: 'five'},
];

const serveUrl = await bundle({entryPoint: path.resolve('src/kit/scenes/entry.tsx'), publicDir: path.resolve('public')});
const browser = await openBrowser('chrome', {browserExecutable: null});
const failures: string[] = [];
const timings: {comp: string; scale: number; width: number; height: number; frames: number; secPerFrame: number}[] = [];

for (const {id, dataset} of COMPS) {
  const composition = await selectComposition({serveUrl, id, puppeteerInstance: browser});
  const p = layoutSceneSequence(rankDemoScenes(dataset)).placements[0];
  const scene = p.scene as RankingSceneData;
  const count = resolveRankReveal(scene).count;
  const tl = rankTimeline(count, 0, scene.timing);
  const len = p.end - p.start;
  const marks = [
    {tag: 'mid', t: tl.reveals[Math.floor(count / 2)] + 0.8, scale: 1},
    {tag: 'hero', t: tl.hero + 0.4, scale: 1},
    {tag: 'done', t: len * RANK_STILL_AT, scale: 1},
    {tag: '4k-done', t: len * RANK_STILL_AT, scale: 2},
  ];
  for (const m of marks) {
    const frame = Math.min(composition.durationInFrames - 1, Math.round((p.start + m.t) * composition.fps));
    const file = path.join(out, `${id}-${m.tag}.png`);
    try {
      await renderStill({composition, serveUrl, output: file, frame, scale: m.scale, puppeteerInstance: browser, logLevel: 'error'});
      console.log(`ok   still ${id} ${m.tag} frame ${frame}`);
    } catch (e) {
      const msg = String((e as Error).message ?? e).split('\n').slice(0, 6).join(' | ');
      failures.push(`${id} ${m.tag}: ${msg}`);
      console.log(`FAIL still ${id} ${m.tag}: ${msg}`);
    }
  }

  // Timing: a 90-frame clip from just before #1 lands (the busiest moment: dim, roll-up, ring, camera push).
  const from = Math.max(0, Math.min(composition.durationInFrames - CLIP_FRAMES, Math.round((p.start + tl.hero - 0.3) * composition.fps)));
  for (const scale of [1, 2]) {
    const clip = async (range: [number, number]): Promise<number> => {
      const t0 = Date.now();
      await renderMedia({composition, serveUrl, codec: 'h264', outputLocation: path.join(out, 'timing.mp4'), frameRange: range, scale, concurrency: 2, crf: 20, puppeteerInstance: browser, logLevel: 'error'});
      return (Date.now() - t0) / 1000;
    };
    try {
      await clip([from, from + 9]); // warm-up
      const seconds = await clip([from, from + CLIP_FRAMES - 1]);
      timings.push({comp: id, scale, width: composition.width * scale, height: composition.height * scale, frames: CLIP_FRAMES, secPerFrame: seconds / CLIP_FRAMES});
      console.log(`time ${id} scale ${scale}: ${(seconds / CLIP_FRAMES).toFixed(2)} s/frame`);
    } catch (e) {
      failures.push(`${id} timing scale ${scale}: ${String((e as Error).message ?? e).split('\n').slice(0, 4).join(' | ')}`);
    }
  }
}
await browser.close({silent: true});

const over = timings.filter((t) => t.scale === 1 && t.secPerFrame > budget);
const lines = [
  '### ranked countdown (Kit-Rank) render timing',
  '| composition | size | frames | s/frame | budget |',
  '|---|---|---|---|---|',
  ...timings.map((t) => `| ${t.comp} | ${t.width}x${t.height} | ${t.frames} | ${t.secPerFrame.toFixed(2)} | ${t.scale === 1 ? `${budget} s (${t.secPerFrame <= budget ? 'ok' : 'OVER'})` : 'report only'} |`),
  '',
  'Software GL, 2 workers, h264 incl. encode, after a warm-up; 90-frame clip starting just before #1 lands.',
];
writeFileSync(path.join(out, 'perf.md'), lines.join('\n') + '\n');
writeFileSync(path.join(out, 'perf.json'), JSON.stringify({budget, timings, failures}, null, 2));
console.log(lines.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
if (failures.length) { console.log(`\n${failures.length} failure(s):\n${failures.join('\n')}`); process.exit(1); }
if (over.length) { console.log(`::error::1080p over budget: ${over.map((t) => `${t.comp} ${t.secPerFrame.toFixed(2)} s/frame`).join(', ')}`); process.exit(2); }
