#!/usr/bin/env node
/**
 * Channel thumbnail (1280x720) for dark and light from one project file, then contrast + layout lint on both. CI only (Chromium).
 *   npm run kit:thumb -- --project src/kit/brand/sample.thumb.json [--out out/thumb]
 * Project file: {"channelPack": {...}, "thumbnail": {"number","label","rank"}}. Exit 1 on any finding.
 */
import {bundle} from '@remotion/bundler';
import {openBrowser, renderStill, selectComposition} from '@remotion/renderer';
import {existsSync, mkdirSync, readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {join, dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {checkPng} from './kit_hero3d_check.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const projectFile = arg('project');
if (!projectFile) { console.error('usage: npm run kit:thumb -- --project <file> [--out out/thumb]'); process.exit(2); }
const project = JSON.parse(readFileSync(resolve(projectFile), 'utf8'));
if (!project.channelPack || !project.thumbnail) { console.error('project needs "channelPack" and "thumbnail"'); process.exit(2); }
const OUT = join(ROOT, arg('out', 'out/thumb'));
mkdirSync(OUT, {recursive: true});
const entry = 'src/kit/brand/entry.tsx';
const serveUrl = await bundle({entryPoint: join(ROOT, entry), publicDir: join(ROOT, 'public')});
const browser = await openBrowser('chrome', {browserExecutable: null, chromiumOptions: {gl: 'swangle'}});
let bad = 0;
for (const mode of ['dark', 'light']) {
  const id = mode === 'dark' ? 'Kit-Thumb-Demo' : 'Kit-Thumb-Demo-Light';
  const inputProps = {...project, mode};
  const composition = await selectComposition({serveUrl, id, inputProps, puppeteerInstance: browser});
  const output = join(OUT, `${project.channelPack.id}-${mode}.png`);
  await renderStill({composition, serveUrl, output, frame: 0, inputProps, puppeteerInstance: browser, imageFormat: 'png', overwrite: true});
  const r = checkPng(output);
  if (!r.ok) { bad++; console.log(`::error::blank thumbnail ${output}`); }
  for (const script of ['kit_contrast_check.mjs', 'kit_layout_lint.mjs']) {
    const res = spawnSync(process.execPath, [join(ROOT, 'scripts', script), '--comp', id, '--entry', entry, '--serve-url', serveUrl, '--props', JSON.stringify(inputProps), '--times', '0', '--no-images', '--out', join(OUT, 'qa', `${mode}-${script.replace(/\.mjs$/, '')}`)], {stdio: 'inherit'});
    if (res.status !== 0) {
      bad++;
      console.log(`::error::${script} (${mode}) exit ${res.status}`);
      const dir = join(OUT, 'qa', `${mode}-${script.replace(/\.mjs$/, '')}`);
      for (const f of ['contrast.json', 'layout-lint.json']) {
        if (!existsSync(join(dir, f))) continue;
        for (const c of JSON.parse(readFileSync(join(dir, f), 'utf8')).compositions ?? []) for (const x of c.findings ?? []) console.log(`::error::${mode} ${f} ${JSON.stringify(x.worst ?? x).slice(0, 380)}`);
      }
    }
  }
}
await browser.close({silent: true});
console.log(`::notice title=thumb::${project.channelPack.id} dark+light, failures=${bad}`);
process.exit(bad ? 1 : 0);
