#!/usr/bin/env node
/** Stills of Kit-Look-Demo[-Vertical], one per scene (frames 30/90/150/210), blank-checked.   node scripts/kit_look_still.mjs --shape=landscape|vertical [--out=out/look] */
import {bundle} from '@remotion/bundler';
import {openBrowser, renderStill, selectComposition} from '@remotion/renderer';
import {mkdirSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {checkPng} from './kit_hero3d_check.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).split('=').slice(1).join('=');
const SHAPE = arg('shape', 'landscape');
const OUT = join(ROOT, arg('out', 'out/look'), SHAPE);
mkdirSync(OUT, {recursive: true});
const id = SHAPE === 'vertical' ? 'Kit-Look-Demo-Vertical' : 'Kit-Look-Demo';
const chromiumOptions = {gl: 'swangle'};
const serveUrl = await bundle({entryPoint: join(ROOT, 'src/kit/demo/lookEntry.tsx'), publicDir: join(ROOT, 'public')});
const browser = await openBrowser('chrome', {browserExecutable: null, chromiumOptions});
const c = await selectComposition({serveUrl, id, puppeteerInstance: browser, chromiumOptions});
let bad = 0;
const t0 = performance.now();
for (const f of [30, 90, 150, 210]) {
  const output = join(OUT, `${id}-f${f}.png`);
  await renderStill({composition: c, serveUrl, output, frame: f, puppeteerInstance: browser, chromiumOptions, imageFormat: 'png', overwrite: true});
  const r = checkPng(output);
  if (!r.ok) { bad++; console.log(`::error::blank or single-colour frame ${output} (std ${r.std})`); }
}
await browser.close({silent: true});
console.log(`::notice title=look ${SHAPE}::4 stills, ${((performance.now() - t0) / 4000).toFixed(2)} s/still, blank=${bad}`);
process.exit(bad ? 1 : 0);
