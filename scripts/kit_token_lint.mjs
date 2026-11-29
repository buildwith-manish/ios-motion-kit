// Token lint: fails on raw hex colours / raw px values in the files listed in scripts/kit_token_lint.config.json.
//   node scripts/kit_token_lint.mjs [--config scripts/kit_token_lint.config.json]
// Each part of the visual-flex task adds its own folders/files to "include" (one line each). Token definition files go in "allowHex".
import {readFileSync, readdirSync, statSync, existsSync} from 'node:fs';
import {join, resolve, dirname, relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {lintSource} from './kit_token_lint_lib.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const cfgPath = resolve(root, argv.includes('--config') ? argv[argv.indexOf('--config') + 1] : 'scripts/kit_token_lint.config.json');
const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
const allowHex = new Set(cfg.allowHex ?? []);
const allowPx = new Set(cfg.allowPx ?? []);
const skip = (f) => /\.test\.tsx?$/.test(f) || /\.d\.ts$/.test(f);

const files = [];
const walk = (p) => {
  if (!existsSync(p)) return;
  if (statSync(p).isDirectory()) { for (const e of readdirSync(p)) walk(join(p, e)); return; }
  if (/\.tsx?$/.test(p) && !skip(p)) files.push(p);
};
for (const entry of cfg.include ?? []) {
  if (!existsSync(resolve(root, entry))) { console.log(`WARN include \"${entry}\" does not exist yet`); continue; }
  walk(resolve(root, entry));
}
let bad = 0;
for (const f of [...new Set(files)].sort()) {
  const rel = relative(root, f).split('\\').join('/');
  for (const v of lintSource(readFileSync(f, 'utf8'), rel, {allowHex: allowHex.has(rel), allowPx: allowPx.has(rel)})) { bad++; console.log(`FAIL ${v.file}:${v.line}: ${v.message}`); }
}
console.log(bad ? `${bad} token violation(s)` : `token lint ok (${files.length} files)`);
process.exit(bad ? 1 : 0);
