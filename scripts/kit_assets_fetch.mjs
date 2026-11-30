#!/usr/bin/env node
// Downloads Release assets-v1 (assets.zip: topic plates + object cutouts) into public/kit/assets/ (gitignored, like kit:fetch-data).
//   node scripts/kit_assets_fetch.mjs                  fetch + unpack if anything is missing or different
//   node scripts/kit_assets_fetch.mjs --check          verify local files against assets-manifest.json, never download
//   node scripts/kit_assets_fetch.mjs --dest-root .    write under another project's root (kit used as a submodule)
// Env: KIT_ASSETS_BASE_URL overrides the manifest's baseUrl. KIT_TOKEN / GH_TOKEN / GITHUB_TOKEN: needed when the kit repo is private.
import {createHash} from 'node:crypto';
import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readZip} from './kit_assets_lib.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(readFileSync(join(here, '..', 'assets-manifest.json'), 'utf8'));
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const check = args.includes('--check');
const root = resolve(opt('--dest-root') ?? join(here, '..'));
const destDir = join(root, manifest.dest);
const base = (process.env.KIT_ASSETS_BASE_URL ?? manifest.baseUrl).replace(/\/$/, '');
const token = process.env.KIT_TOKEN ?? process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN;
const sha = (buf) => createHash('sha256').update(buf).digest('hex');

const missing = () => manifest.files.filter((f) => {
  const p = join(destDir, f.path);
  return !existsSync(p) || sha(readFileSync(p)) !== f.sha256;
});

const download = async () => {
  const rel = /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/releases\/download\/([^/]+)$/.exec(base);
  if (token && rel) {
    const api = `https://api.github.com/repos/${rel[1]}/${rel[2]}`;
    const auth = {Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28'};
    const r = await fetch(`${api}/releases/tags/${rel[3]}`, {headers: {...auth, Accept: 'application/vnd.github+json'}});
    if (!r.ok) throw new Error(`HTTP ${r.status} reading release ${rel[3]} (does it exist, and may the token read the kit repo?)`);
    const asset = (await r.json()).assets.find((a) => a.name === manifest.asset);
    if (!asset) throw new Error(`asset ${manifest.asset} is not in release ${rel[3]}`);
    const res = await fetch(`${api}/releases/assets/${asset.id}`, {headers: {...auth, Accept: 'application/octet-stream'}, redirect: 'follow'});
    if (!res.ok) throw new Error(`HTTP ${res.status} downloading ${manifest.asset}`);
    return Buffer.from(await res.arrayBuffer());
  }
  const res = await fetch(`${base}/${manifest.asset}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}${res.status === 404 ? ` (release ${manifest.tag} missing, or private kit repo: set KIT_TOKEN)` : ''}`);
  return Buffer.from(await res.arrayBuffer());
};

const todo = missing();
if (!todo.length) { console.log(`ok       ${manifest.files.length} files in ${manifest.dest}`); console.log('PASS'); process.exit(0); }
if (check) { for (const f of todo) console.error(`MISSING/DIFFERENT ${manifest.dest}${f.path}`); console.error(`FAIL: ${todo.length} file(s)`); process.exit(1); }

let done = false;
for (let attempt = 1; attempt <= 3 && !done; attempt++) {
  try {
    const zip = await download();
    if (sha(zip) !== manifest.sha256) throw new Error(`checksum mismatch for ${manifest.asset}`);
    const entries = new Map(readZip(zip).map((e) => [e.name, e.data]));
    for (const f of manifest.files) {
      const data = entries.get(f.path);
      if (!data) throw new Error(`${f.path} is not in ${manifest.asset}`);
      if (sha(data) !== f.sha256) throw new Error(`checksum mismatch for ${f.path}`);
    }
    for (const f of manifest.files) {
      const dest = join(destDir, f.path);
      if (!resolve(dest).startsWith(resolve(destDir) + '/')) throw new Error(`unsafe path ${f.path}`);
      mkdirSync(dirname(dest), {recursive: true});
      writeFileSync(dest + '.part', entries.get(f.path)); renameSync(dest + '.part', dest);
    }
    console.log(`fetched  ${manifest.files.length} files (${(zip.length / 1048576).toFixed(1)} MB) into ${manifest.dest}`);
    done = true;
  } catch (e) {
    console.error(`attempt ${attempt} failed: ${e.message}`);
    if (attempt < 3) await new Promise((r) => setTimeout(r, 1500 * attempt));
  }
}
if (!done) { console.error('FAIL'); process.exit(1); }
console.log('PASS');
