// Every style pack, both appearances: contrast table (maths), safe-area insets, gain/loss separation. Exits 1 on any FAIL.
//   node scripts/kit_stylepack_check.mjs [--verbose]
import {build} from 'esbuild';
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve, dirname} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'node_modules/.cache/kit-stylepack');
mkdirSync(out, {recursive: true});
writeFileSync(resolve(out, 'entry.ts'), `export * from '${resolve(root, 'src/kit/styles/index.ts')}'; export {midnight} from '${resolve(root, 'src/kit/tokens/themes.ts')}'; export {contrastTable, lum, parseColor} from '${resolve(root, 'src/kit/tokens/contrast.ts')}';`);
await build({
  entryPoints: [resolve(out, 'entry.ts')], outfile: resolve(out, 'bundle.mjs'), bundle: true, format: 'esm', platform: 'node', logLevel: 'error',
  plugins: [{name: 'stub-remotion', setup: (b) => {
    b.onResolve({filter: /^remotion$/}, () => ({path: 'remotion', namespace: 'stub'}));
    b.onLoad({filter: /.*/, namespace: 'stub'}, () => ({contents: 'export const cancelRender=()=>{};export const continueRender=()=>{};export const delayRender=()=>0;export const staticFile=(f)=>"/"+f;', loader: 'js'}));
  }}],
});
const k = await import(pathToFileURL(resolve(out, 'bundle.mjs')).href);
const verbose = process.argv.includes('--verbose');
const pad = (v, n) => String(v).padEnd(n);
const lr = (a, b) => { const [x, y] = [k.lum(k.parseColor(a).rgb), k.lum(k.parseColor(b).rgb)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
let fails = 0, rows = 0;
console.log([pad('pack', 20), pad('look', 6), pad('contrast rows', 14), pad('safe-area', 10), pad('gain/loss', 10), 'result'].join(' '));
for (const name of k.STYLE_PACK_NAMES) {
  for (const appearance of ['dark', 'light']) {
    const theme = k.themeFromPack(k.STYLE_PACKS[name], appearance);
    const table = k.contrastTable(theme);
    const bad = table.filter((r) => !r.pass);
    const safeOk = JSON.stringify(theme.safeArea) === JSON.stringify(k.midnight.safeArea);
    const sep = Math.min(lr(theme.style.gain, theme.style.loss), lr(theme.style.gainFill, theme.style.lossFill));
    const sepOk = sep >= k.GAIN_LOSS_MIN_LUM_RATIO - 0.01;
    const ok = !bad.length && safeOk && sepOk;
    rows += table.length;
    if (!ok) fails++;
    console.log([pad(name, 20), pad(appearance, 6), pad(`${table.length - bad.length}/${table.length}`, 14), pad(safeOk ? 'same' : 'DIFF', 10), pad(sep.toFixed(2), 10), ok ? 'PASS' : 'FAIL'].join(' '));
    if (!ok || verbose) for (const r of bad) console.log(`  FAIL ${name}/${appearance}: ${r.role} on ${r.surface}/${r.backdrop} ${r.ratio}:1 < ${r.required}:1`);
  }
}
console.log(`\n${fails === 0 ? 'ALL PASS' : fails + ' FAIL'} (${k.STYLE_PACK_NAMES.length} packs x 2 appearances, ${rows} contrast rows)`);
process.exit(fails ? 1 : 0);
