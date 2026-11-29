#!/usr/bin/env node
/**
 * Validates every figure-set dataset listed in data.manifest.json: totals add up, ranks match values, one rounding style, as-of date and source present.
 *   node scripts/kit_figures_check.mjs [--root .] [--manifest data.manifest.json]
 * Exit 0 ok, 1 problems (each line names the dataset and the field), 2 could not run. Datasets that are not figure sets (no `rows` with `value`) are skipped.
 */
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {loadKit} from './kit_episode_lib.mjs';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const root = resolve(opt('--root', '.'));
const mpath = resolve(root, opt('--manifest', 'data.manifest.json'));
if (!existsSync(mpath)) { console.error(`could not run: ${mpath} not found`); process.exit(2); }
const manifest = JSON.parse(readFileSync(mpath, 'utf8'));
const kit = await loadKit();
let sets = 0; const problems = [];
for (const d of manifest.datasets ?? []) {
  const f = resolve(root, d.file ?? '');
  if (!d.file || !/\.json$/i.test(d.file) || !existsSync(f)) continue;
  const data = JSON.parse(readFileSync(f, 'utf8'));
  if (!kit.isFigureSet(data)) continue;
  sets++;
  problems.push(...kit.validateFigureSet(d.id, data, {asOf: d.retrievedDate, source: d.sourceName}));
}
for (const p of problems) console.error(`FAIL  dataset ${p.dataset}, field ${p.field}: ${p.message}`);
console.log(problems.length ? `FAIL: ${problems.length} problem(s) in ${sets} figure set(s)` : `PASS: ${sets} figure set(s)`);
process.exit(problems.length ? 1 : 0);
