/**
 * Review stills and render timing for the valueChange "worth after adjusting" demo (Kit-ValueShift-Demo[-Vertical]).
 * Dev/CI only (needs a browser). Stills of each scene (entrance and mid-roll for the first, settled for all), then seconds per
 * frame for a 90-frame clip at 1080p (scale 1) and 4K (scale 2), with the 1080p budget checked.
 *   npx tsx scripts/kit_value_shift_report.mts [--out=out/kit-value-shift] [--budget=1.5]
 * Timing = wall time of renderMedia over the clip (software GL, 2 workers, h264, browser already open, after a warm-up),
 * so it includes encoding. Exit 1 on a failed still, exit 2 when 1080p is over budget.
 */
import {bundle} from '@remotion/bundler';
import {openBrowser, renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import {appendFileSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {layoutSceneSequence} from '../src/kit/scenes/sequence';
import type {SceneDefinition} from '../src/kit/scenes/types';

const arg = (name: string, fallback: string): string => (process.argv.find((a) => a.startsWith(`--${name}=`)) ?? `--${name}=${fallback}`).slice(name.length + 3);
const out = path.resolve(arg('out', 'out/kit-value-shift'));
const budget = Number(arg('budget', '1.5'));
mkdirSync(out, {recursive: true});

const STILL_AT = 0.85;
const CLIP_FRAMES = 90;
const IDS = ['Kit-ValueShift-Demo', 'Kit-ValueShift-Demo-Vertical'] as const;
const scenes = JSON.parse(readFileSync('src/kit/scenes/valueShiftSample.json', 'utf8')).scenes as SceneDefinition[];
const layout = layoutSceneSequence(scenes);

const serveUrl = await bundle({entryPoint: path.resolve('src/kit/scenes/entry.tsx'), publicDir: path.resolve('public')});
const browser = await openBrowser('chrome', {browserExecutable: null});
const failures: string[] = [];
const timings: {comp: string; scale: number; width: number; height: number; frames: number; seconds: number; secPerFrame: number}[] = [];

for (const id of IDS) {
  const composition = await selectComposition({serveUrl, id, puppeteerInstance: browser});
  for (const [index, p] of layout.placements.entries()) {
    const marks = [{tag: 'done', t: (p.end - p.start) * STILL_AT}, ...(index === 0 ? [{tag: 'enter', t: 0.55}, {tag: 'roll', t: 1.5}] : [])];
    for (const m of marks) {
      const frame = Math.min(composition.durationInFrames - 1, Math.round((p.start + m.t) * composition.fps));
      const file = path.join(out, `${id}-${p.scene.id}-${m.tag}.png`);
      try {
        await renderStill({composition, serveUrl, output: file, frame, puppeteerInstance: browser, logLevel: 'error'});
        console.log(`ok   still ${id} ${p.scene.id} ${m.tag} frame ${frame}`);
      } catch (e) {
        const msg = String((e as Error).message ?? e).split('\n').slice(0, 6).join(' | ');
        failures.push(`${id} ${p.scene.id} ${m.tag}: ${msg}`);
        console.log(`FAIL still ${id} ${p.scene.id} ${m.tag}: ${msg}`);
      }
    }
  }
  // 4K still of the settled first scene (artifact only).
  try {
    const p = layout.placements[0];
    await renderStill({composition, serveUrl, output: path.join(out, `${id}-4k-done.png`), frame: Math.round((p.start + (p.end - p.start) * STILL_AT) * composition.fps), scale: 2, puppeteerInstance: browser, logLevel: 'error'});
  } catch (e) { failures.push(`${id} 4k still: ${String((e as Error).message ?? e).split('\n')[0]}`); }

  // Timing: frames 90..179 cover the number roll and the parts landing in the first scene.
  for (const scale of [1, 2]) {
    const clip = async (range: [number, number]): Promise<number> => {
      const t0 = Date.now();
      await renderMedia({composition, serveUrl, codec: 'h264', outputLocation: path.join(out, 'timing.mp4'), frameRange: range, scale, concurrency: 2, crf: 20, puppeteerInstance: browser, logLevel: 'error'});
      return (Date.now() - t0) / 1000;
    };
    try {
      await clip([90, 99]); // warm-up
      const seconds = await clip([90, 90 + CLIP_FRAMES - 1]);
      timings.push({comp: id, scale, width: composition.width * scale, height: composition.height * scale, frames: CLIP_FRAMES, seconds, secPerFrame: seconds / CLIP_FRAMES});
      console.log(`time ${id} scale ${scale} (${composition.width * scale}x${composition.height * scale}): ${seconds.toFixed(1)} s for ${CLIP_FRAMES} frames = ${(seconds / CLIP_FRAMES).toFixed(2)} s/frame`);
    } catch (e) {
      failures.push(`${id} timing scale ${scale}: ${String((e as Error).message ?? e).split('\n').slice(0, 4).join(' | ')}`);
    }
  }
}
await browser.close({silent: true});

const over = timings.filter((t) => t.scale === 1 && t.secPerFrame > budget);
const lines = [
  '### valueChange (Kit-ValueShift) render timing',
  '| composition | size | frames | s/frame | budget |',
  '|---|---|---|---|---|',
  ...timings.map((t) => `| ${t.comp} | ${t.width}x${t.height} | ${t.frames} | ${t.secPerFrame.toFixed(2)} | ${t.scale === 1 ? `${budget} s (${t.secPerFrame <= budget ? 'ok' : 'OVER'})` : 'report only'} |`),
  '',
  'Software GL, 2 workers, h264 incl. encode, after a warm-up; frames 90-179 (number roll and parts landing).',
];
writeFileSync(path.join(out, 'perf.md'), lines.join('\n') + '\n');
writeFileSync(path.join(out, 'perf.json'), JSON.stringify({budget, timings, failures}, null, 2));
console.log(lines.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
if (failures.length) { console.log(`\n${failures.length} failure(s):\n${failures.join('\n')}`); process.exit(1); }
if (over.length) { console.log(`::error::1080p over budget: ${over.map((t) => `${t.comp} ${t.secPerFrame.toFixed(2)} s/frame`).join(', ')}`); process.exit(2); }
