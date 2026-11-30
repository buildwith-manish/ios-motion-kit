#!/usr/bin/env node
// Verifies assets-manifest.json against src/kit/photos/assets.index.json: same names and files, sizes, objects carry alpha.
//   node scripts/kit_assets_check.mjs                 manifest vs index (always); fetched files vs manifest too when public/kit/assets exists
//   node scripts/kit_assets_check.mjs --require-files fail if the files are not fetched
//   node scripts/kit_assets_check.mjs --dest-root .   check another project's public/kit/assets
//   node scripts/kit_assets_check.mjs --write-manifest --zip assets.zip --dir <unpacked dir> --tag assets-v1   (re)write assets-manifest.json for a NEW tag
// Exit 1 on any finding.
import {createHash} from 'node:crypto';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {imageSize, pngAlphaStats} from './kit_assets_lib.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const kitRoot = join(here, '..');
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const sha = (buf) => createHash('sha256').update(buf).digest('hex');
const indexPath = join(kitRoot, 'src/kit/photos/assets.index.json');
const manifestPath = join(kitRoot, 'assets-manifest.json');
const index = JSON.parse(readFileSync(indexPath, 'utf8'));
const entries = [...index.objects.map((o) => ({...o, kind: 'object'})), ...index.topics.map((t) => ({...t, kind: 'topic'}))];

if (args.includes('--write-manifest')) {
  const zip = resolve(opt('--zip') ?? ''), dir = resolve(opt('--dir') ?? ''), tag = opt('--tag') ?? 'assets-v1';
  const files = [...entries.map((e) => e.file), 'assets.index.json'].map((path) => {
    const data = readFileSync(join(dir, path));
    const e = entries.find((x) => x.file === path);
    const row = {path, bytes: data.length, sha256: sha(data)};
    if (e) { const s = imageSize(data); row.size = [s.width, s.height]; row.kind = e.kind; row.name = e.name; if (e.kind === 'object') row.alpha = pngAlphaStats(data).hasAlpha; }
    return row;
  });
  const repo = JSON.parse(readFileSync(join(kitRoot, 'data-manifest.json'), 'utf8')).baseUrl.replace(/\/releases\/download\/.*$/, '');
  const out = {tag, asset: 'assets.zip', baseUrl: `${repo}/releases/download/${tag}`, dest: 'public/kit/assets/', bytes: readFileSync(zip).length, sha256: sha(readFileSync(zip)), note: 'Topic plates and object cutouts kept out of git. Fetch with: npm run kit:fetch-assets', files};
  writeFileSync(manifestPath, JSON.stringify(out, null, 2) + '\n');
  console.log(`wrote assets-manifest.json (${files.length} files)`);
  process.exit(0);
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const problems = [];
const say = (m) => problems.push(m);
const byPath = new Map(manifest.files.map((f) => [f.path, f]));
if (!/^assets-v\d+$/.test(manifest.tag)) say(`manifest tag "${manifest.tag}" should look like assets-v1`);
if (!/^[0-9a-f]{64}$/.test(manifest.sha256 ?? '')) say('manifest sha256 of the zip is missing or malformed');
if (!manifest.baseUrl?.endsWith(`/${manifest.tag}`)) say(`manifest baseUrl must end with the tag /${manifest.tag}`);
for (const e of entries) {
  const f = byPath.get(e.file);
  if (!f) { say(`${e.kind} "${e.name}": ${e.file} is in assets.index.json but not in assets-manifest.json`); continue; }
  if (e.file !== `${e.kind === 'object' ? 'objects' : 'topics'}/${e.name}.${e.kind === 'object' ? 'png' : 'jpg'}`) say(`${e.kind} "${e.name}": unexpected file name ${e.file}`);
  if (f.size?.[0] !== e.size[0] || f.size?.[1] !== e.size[1]) say(`${e.file}: manifest size ${JSON.stringify(f.size)} differs from index ${JSON.stringify(e.size)}`);
  if (e.kind === 'object' && !f.alpha) say(`${e.file}: object must have an alpha channel (manifest says alpha=${f.alpha})`);
  if (!f.bytes || f.bytes > 1024 * 1024 * 2) say(`${e.file}: bytes ${f.bytes} missing or implausible`);
  if (!/^[0-9a-f]{64}$/.test(f.sha256 ?? '')) say(`${e.file}: sha256 missing or malformed`);
}
for (const f of manifest.files) if (f.path !== 'assets.index.json' && !entries.some((e) => e.file === f.path)) say(`${f.path}: in assets-manifest.json but not in assets.index.json`);
const names = entries.map((e) => `${e.kind}/${e.name}`);
for (const n of names) if (names.indexOf(n) !== names.lastIndexOf(n)) say(`duplicate name ${n}`);

const dest = join(resolve(opt('--dest-root') ?? kitRoot), manifest.dest);
let checked = 0;
if (!existsSync(dest)) {
  if (args.includes('--require-files')) say(`${manifest.dest} not found: run npm run kit:fetch-assets`);
  else console.log(`note: ${manifest.dest} not fetched, pixel and checksum checks skipped (run npm run kit:fetch-assets)`);
} else {
  for (const f of manifest.files) {
    const p = join(dest, f.path);
    if (!existsSync(p)) { say(`${f.path}: not fetched (run npm run kit:fetch-assets)`); continue; }
    const data = readFileSync(p);
    checked++;
    if (data.length !== f.bytes) say(`${f.path}: ${data.length} bytes, manifest says ${f.bytes}`);
    else if (sha(data) !== f.sha256) say(`${f.path}: sha256 differs from manifest`);
    if (f.size) {
      const s = imageSize(data);
      if (s.width !== f.size[0] || s.height !== f.size[1]) say(`${f.path}: ${s.width}x${s.height}, index says ${f.size[0]}x${f.size[1]}`);
    }
    if (f.kind === 'object') {
      const a = pngAlphaStats(data);
      if (!a.hasAlpha) say(`${f.path}: no transparent pixels (cutout background not removed?)`);
      else if (!a.cornersClear) say(`${f.path}: corner pixels are not transparent`);
    }
  }
}
console.log(`assets check: ${entries.length} index entries, ${manifest.files.length} manifest files, ${checked} files on disk verified`);
if (problems.length) { console.error('FAIL\n' + problems.map((p) => ' - ' + p).join('\n')); process.exit(1); }
console.log('PASS');
