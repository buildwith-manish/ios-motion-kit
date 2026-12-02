#!/usr/bin/env node
/**
 * Renders the Kit-ChapterCard-* demo stills and measures seconds per frame. Dev/CI only (needs a browser: run it in
 * GitHub Actions, workflow "Kit ChapterCard stills").
 *
 *   node scripts/kit_chapter_card_stills.mjs [--label=before] [--out=docs/previews/kit-chapter-card] [--cases=A-3,B-5,...] [--repeat=3] [--browser=<chrome>]
 *
 * Per case and shape (Landscape 1920x1080, Vertical 1080x1920), written to <out>/<label>/:
 *   <case>-<shape>-<enter|settled|leave>.png   1080p stills at 0.2 s, 0.9 s and duration - 0.2 s
 *   crop4k-<case>-<shape>-<settled|ring>.png   4K (--scale=2) render at 0.9 s and 1.4 s, lower half kept at native 4K pixels
 *                                              (strip line, nodes, underline; the ring only exists after 0.9 s, so 1.4 s shows it)
 *   report.json                                seconds per frame at 1080p and at 4K (median of repeats, reused browser, no launch cost)
 * The full 4K frames are never kept.
 */
import {bundle} from '@remotion/bundler';
import {openBrowser, renderStill, selectComposition} from '@remotion/renderer';
import {execFileSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).split('=').slice(1).join('=');
const LABEL = arg('label', 'before');
const OUT = join(ROOT, arg('out', 'docs/previews/kit-chapter-card'), LABEL);
const REPEAT = Math.max(1, Number(arg('repeat', 3)));
const BROWSER = arg('browser', '') || null;
const ALL_CASES = ['A-3', 'B-5', 'C-8', 'D-8Long', 'E-Map', 'E-Chart', 'F-First', 'F-Last'];
const CASES = arg('cases', ALL_CASES.join(',')).split(',').filter(Boolean);
const SHAPES = ['Landscape', 'Vertical'];
const FPS = 30;
const DURATION = 2.5; // CHAPTER_CARD_SECONDS in ChapterCardDemo.tsx
const MOMENTS = [['enter', 0.2], ['settled', 0.9], ['leave', DURATION - 0.2]];
const MOMENTS_4K = [['settled', 0.9], ['ring', 1.4]];

mkdirSync(OUT, {recursive: true});
const tmp = mkdtempSync(join(tmpdir(), 'chapter-card-'));
const serveUrl = await bundle({entryPoint: join(ROOT, 'src/kit/demo/entry.tsx'), publicDir: join(ROOT, 'public')});
const browser = await openBrowser('chrome', {browserExecutable: BROWSER});
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const comps = new Map();
const still = async (id, sec, output, scale) => {
  if (!comps.has(id)) comps.set(id, await selectComposition({serveUrl, id, puppeteerInstance: browser, browserExecutable: BROWSER}));
  const t0 = performance.now();
  await renderStill({composition: comps.get(id), serveUrl, output, frame: Math.round(sec * FPS), scale, puppeteerInstance: browser, imageFormat: 'png', overwrite: true});
  return (performance.now() - t0) / 1000;
};

const results = [];
const bySize = {'1080p': [], '4k': []};
for (const key of CASES) for (const shape of SHAPES) {
  const id = `Kit-ChapterCard-${key}-${shape}`;
  for (const [name, sec] of MOMENTS) {
    const times = [];
    for (let i = 0; i < REPEAT; i++) times.push(await still(id, sec, join(OUT, `${key}-${shape}-${name}.png`), 1));
    const s = +median(times).toFixed(2);
    results.push({case: key, shape, moment: name, seconds: sec, size: '1080p', secondsPerFrame: s});
    bySize['1080p'].push(s);
    console.log(id, name, `${s} s/frame (1080p)`);
  }
  for (const [name, sec] of MOMENTS_4K) {
    const big = join(tmp, `${key}-${shape}-${name}.png`);
    const times = [];
    for (let i = 0; i < Math.min(REPEAT, 2); i++) times.push(await still(id, sec, big, 2));
    const s = +median(times).toFixed(2);
    results.push({case: key, shape, moment: name, seconds: sec, size: '4k', secondsPerFrame: s});
    bySize['4k'].push(s);
    const crop = shape === 'Landscape' ? '1920x1080' : '2160x1920'; // lower half of the 4K frame, native pixels
    execFileSync('convert', [big, '-gravity', 'south', '-crop', `${crop}+0+0`, '+repage', join(OUT, `crop4k-${key}-${shape}-${name}.png`)]);
    rmSync(big, {force: true});
    console.log(id, name, `${s} s/frame (4K, scale 2)`);
  }
}
const report = {
  label: LABEL,
  note: 'seconds per still on a reused browser (no launch cost), software GL, GitHub-hosted runner; median of repeats (3 at 1080p, 2 at 4K). 4K = --scale=2.',
  fps: FPS,
  duration: DURATION,
  medianSecondsPerFrame: {'1080p': +median(bySize['1080p']).toFixed(2), '4k': +median(bySize['4k']).toFixed(2)},
  results,
};
writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 2) + '\n');
rmSync(tmp, {recursive: true, force: true});
await browser.close(true).catch(() => {});
console.log('median s/frame', JSON.stringify(report.medianSecondsPerFrame), '->', OUT);
