#!/usr/bin/env node
/**
 * Thumbnail lab: lint every thumbnail of a project file (pure rules, dark + light), series guard, 3 variants for the first
 * spec with `variants`, then render PNGs plus 168 px and grayscale 168 px previews (CI artifact). Rendering needs Chromium (CI only).
 *   npm run kit:thumb-lab -- --project src/kit/brand/sample.thumblab.json [--out out/thumb-lab] [--strict] [--no-render]
 * Project: {"channelPack": {...}, "thumbs": [ThumbSpec...], "recent": [ThumbSpec...]?}. Warnings by default; --strict makes findings fail (exit 1).
 */
import {build} from 'esbuild';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join, dirname, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const flag = (k) => process.argv.includes(`--${k}`);
const projectFile = arg('project');
if (!projectFile) { console.error('usage: npm run kit:thumb-lab -- --project <file> [--out out/thumb-lab] [--strict] [--no-render]'); process.exit(2); }
const project = JSON.parse(readFileSync(resolve(projectFile), 'utf8'));
if (!project.channelPack || !Array.isArray(project.thumbs) || !project.thumbs.length) { console.error('project needs "channelPack" and a non-empty "thumbs" array'); process.exit(2); }
const strict = flag('strict');
const OUT = join(ROOT, arg('out', 'out/thumb-lab'));
mkdirSync(OUT, {recursive: true});

// Pure rules: bundle the TS (Remotion stubbed) so no browser is involved.
const cache = join(ROOT, 'node_modules/.cache/kit-thumb-lab'); mkdirSync(cache, {recursive: true});
writeFileSync(join(cache, 'entry.ts'), `export * from '${join(ROOT, 'src/kit/brand/thumbLab.ts')}'; export {assertChannelPack, channelTheme} from '${join(ROOT, 'src/kit/brand/channelPack.ts')}';`);
await build({entryPoints: [join(cache, 'entry.ts')], outfile: join(cache, 'bundle.mjs'), bundle: true, format: 'esm', platform: 'node', logLevel: 'error',
  plugins: [{name: 'stub-remotion', setup: (b) => { b.onResolve({filter: /^remotion$/}, () => ({path: 'remotion', namespace: 'stub'})); b.onLoad({filter: /.*/, namespace: 'stub'}, () => ({contents: 'export const cancelRender=()=>{};export const continueRender=()=>{};export const delayRender=()=>0;export const staticFile=(f)=>"/"+f;export const useCurrentFrame=()=>0;', loader: 'js'})); }}]});
const T = await import(pathToFileURL(join(cache, 'bundle.mjs')).href);
const pack = T.assertChannelPack(project.channelPack);

const items = [];
for (const spec of project.thumbs) {
  items.push({id: spec.id ?? spec.layout, spec});
  if (spec.variants) { const vs = T.makeVariants(spec); for (const p of T.variantProblems(vs)) items.push({id: `${spec.id}-variants`, problem: p}); for (const v of vs) items.push({id: `${spec.id}-${v.id}`, spec: v.spec}); }
}
let findings = 0; const rows = []; const report = [];
for (const it of items) {
  if (it.problem) { findings++; console.log(`::${strict ? 'error' : 'warning'} title=thumb ${it.id}::${it.problem}`); continue; }
  for (const mode of ['dark', 'light']) {
    const theme = T.channelTheme(pack, mode, {width: 1280, height: 720, fps: 30});
    const f = T.lintThumb(T.layoutSlots(it.spec), T.thumbColors(T.withAccent(theme, it.spec.accent)), {strict});
    for (const x of f) { findings++; console.log(`::${x.level === 'error' ? 'error' : 'warning'} title=thumb ${it.id} (${mode})::${x.rule}${x.slot ? ` [${x.slot}]` : ''}: ${x.detail}`); }
    rows.push([it.id, mode, String(f.length), f.map((x) => x.rule).join(',') || '-']);
    report.push({id: it.id, mode, findings: f});
  }
}
const series = T.seriesGuard([...(project.recent ?? []), ...project.thumbs], {strict});
for (const s of series) { findings++; console.log(`::${s.level === 'error' ? 'error' : 'warning'} title=thumb series::${s.a} and ${s.b} look alike (${s.score}: ${s.reasons.join(', ')})`); }
const w = (c) => Math.max(...rows.map((r) => r[c].length), 8);
console.log(`\nThumbnail lint (${strict ? 'strict' : 'warn'})\n${['thumbnail', 'mode', 'findings', 'rules'].map((h, i) => h.padEnd(w(i))).join('  ')}\n${rows.map((r) => r.map((c, i) => c.padEnd(w(i))).join('  ')).join('\n')}`);
writeFileSync(join(OUT, 'thumb-lint.json'), JSON.stringify({strict, report, series}, null, 2));

if (!flag('no-render')) {
  const {bundle} = await import('@remotion/bundler');
  const {openBrowser, renderStill, selectComposition} = await import('@remotion/renderer');
  const {checkPng} = await import('./kit_hero3d_check.mjs');
  const {writePreviews} = await import('./kit_thumb_preview.mjs');
  const serveUrl = await bundle({entryPoint: join(ROOT, 'src/kit/brand/entry.tsx'), publicDir: join(ROOT, 'public')});
  const browser = await openBrowser('chrome', {browserExecutable: null, chromiumOptions: {gl: 'swangle'}});
  let bad = 0;
  for (const it of items) {
    if (!it.spec) continue;
    const inputProps = {channelPack: project.channelPack, thumb: it.spec, mode: 'dark'};
    const composition = await selectComposition({serveUrl, id: 'Kit-ThumbLab', inputProps, puppeteerInstance: browser});
    const output = join(OUT, `${it.id}.png`);
    await renderStill({composition, serveUrl, output, frame: 0, inputProps, puppeteerInstance: browser, imageFormat: 'png', overwrite: true});
    if (!checkPng(output).ok) { bad++; console.log(`::error::blank thumbnail ${output}`); }
    writePreviews(output);
  }
  await browser.close({silent: true});
  console.log(`::notice title=thumb-lab::${items.filter((i) => i.spec).length} thumbnails rendered with 168 px and grayscale previews, blank=${bad}`);
  if (bad) process.exit(1);
}
console.log(`::notice title=thumb-lab::${findings} lint finding(s)${strict ? ' (strict)' : ''}`);
process.exit(strict && findings ? 1 : 0);
