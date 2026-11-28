#!/usr/bin/env node
/**
 * One CI part of Kit-Hero3D-Demo (software GL, same flags as map_3d_still).
 *   node scripts/kit_hero3d_render.mjs --part=1..4 [--out=out/hero3d]
 * Parts 1-3: render a 90-frame range (card, coin, bar stack), check every frame, save first/mid/last stills + time.json + part.mp4.
 * Part 4: CSS fallback stills of all three objects + determinism check (same frame twice, sha256).
 */
import {bundle} from '@remotion/bundler';
import {openBrowser, renderStill, selectComposition} from '@remotion/renderer';
import {mkdirSync, copyFileSync, writeFileSync, readFileSync, rmSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {checkPng} from './kit_hero3d_check.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).split('=').slice(1).join('=');
const PART = Number(arg('part', 1));
const BASE = join(ROOT, arg('out', 'out/hero3d'));
const OUT = join(BASE, `part-${PART}`), FR = join(BASE, `frames-${PART}`);
mkdirSync(OUT, {recursive: true}); mkdirSync(FR, {recursive: true});
const RANGES = {1: [0, 89], 2: [90, 179], 3: [180, 269]};
const chromiumOptions = {gl: 'swangle'};
const serveUrl = await bundle({entryPoint: join(ROOT, 'src/kit/demo/hero3dEntry.tsx'), publicDir: join(ROOT, 'public')});
const browser = await openBrowser('chrome', {browserExecutable: null, chromiumOptions});
const c = await selectComposition({serveUrl, id: 'Kit-Hero3D-Demo', inputProps: {theme: 'midnight', real3d: true}, puppeteerInstance: browser, chromiumOptions});
const draw = async (frame, output, real3d) => {
  const t0 = performance.now();
  await renderStill({composition: c, serveUrl, output, frame, inputProps: {theme: 'midnight', real3d}, puppeteerInstance: browser, chromiumOptions, imageFormat: 'png', overwrite: true});
  return (performance.now() - t0) / 1000;
};
const sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex');
const t00 = performance.now();
let frames = 0, fail = 0;
const bad = [];

if (PART <= 3) {
  const [a, b] = RANGES[PART];
  for (let f = a; f <= b; f++) {
    const file = join(FR, `f${String(f).padStart(4, '0')}.png`);
    await draw(f, file, true);
    frames++;
    const r = checkPng(file);
    if (!r.ok) { fail++; bad.push(`${f}:std${r.std}`); }
  }
  const mid = Math.round((a + b) / 2);
  [['first', a], ['mid', mid], ['last', b]].forEach(([n, f]) => copyFileSync(join(FR, `f${String(f).padStart(4, '0')}.png`), join(OUT, `${n}-f${f}.png`)));
  const enc = spawnSync('ffmpeg', ['-y', '-v', 'error', '-framerate', '30', '-start_number', String(a), '-i', join(FR, 'f%04d.png'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-r', '30', join(OUT, 'part.mp4')]);
  if (enc.status !== 0) { fail++; bad.push('ffmpeg:' + String(enc.stderr).slice(0, 120)); }
} else {
  const names = {45: 'card', 135: 'coin', 225: 'bar'};
  for (const [f, n] of Object.entries(names)) {
    const file = join(OUT, `css-${n}-f${f}.png`);
    await draw(Number(f), file, false);
    frames++;
    const r = checkPng(file);
    if (!r.ok) { fail++; bad.push(`css-${n}:std${r.std}`); }
  }
  const det = {};
  for (const [label, real] of [['three', true], ['css', false]]) {
    const x = join(BASE, `det-${label}-1.png`), y = join(BASE, `det-${label}-2.png`);
    await draw(45, x, real); await draw(45, y, real);
    frames += 2;
    det[label] = {same: sha(x) === sha(y), hash: sha(x).slice(0, 12)};
    if (!det[label].same) { fail++; bad.push(`determinism-${label}`); }
    if (label === 'three') copyFileSync(x, join(OUT, 'det-three.png'));
  }
  writeFileSync(join(OUT, 'determinism.json'), JSON.stringify(det));
  console.log(`::notice title=hero3d determinism::three=${det.three.same} css=${det.css.same}`);
}
await browser.close({silent: true});
const total = (performance.now() - t00) / 1000;
writeFileSync(join(OUT, 'time.json'), JSON.stringify({part: PART, frames, secPerFrame: total / frames, totalSec: total, failures: bad}));
rmSync(FR, {recursive: true, force: true});
console.log(`::notice title=hero3d part ${PART}::frames=${frames} s/frame=${(total / frames).toFixed(2)} total=${total.toFixed(0)}s failures=${bad.length}`);
if (fail) { console.log(`::error::hero3d part ${PART} failed: ${bad.join(', ')}`); process.exit(1); }
