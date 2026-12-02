// Scaffolds the CI files of a new video repo that uses this kit as a git submodule (and adds them to an existing one): the .github workflows
// (including srt.yml), data.manifest.json, srt.config.json and loop.config.json (the loop check). Existing files are never overwritten.
//   node scripts/kit_init.mjs <target-dir> [--tag reuse-v1] [--kit-url https://github.com/buildwith-manish/ios-motion-kit.git]
import {cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const target = argv.find((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--'));
if (!target) { console.error('usage: node scripts/kit_init.mjs <target-dir> [--tag <kit tag>] [--kit-url <url>]'); process.exit(2); }
const tag = opt('--tag', 'reuse-v1');
const kitUrl = opt('--kit-url', 'https://github.com/buildwith-manish/ios-motion-kit.git');
const src = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'templates', 'video');
const dest = path.resolve(target);
mkdirSync(dest, {recursive: true});
const walk = (dir) => readdirSync(dir).flatMap((n) => (statSync(path.join(dir, n)).isDirectory() ? walk(path.join(dir, n)) : [path.join(dir, n)]));
let written = 0;
for (const f of walk(src)) {
  const rel = path.relative(src, f); const out = path.join(dest, rel);
  if (!rel.startsWith('.github') && rel !== 'data.manifest.json' && rel !== 'srt.config.json' && rel !== 'loop.config.json') continue; // the rest of the template is for scripts/new-video.mjs
  if (existsSync(out)) { console.log(`kept     ${rel}`); continue; }
  mkdirSync(path.dirname(out), {recursive: true});
  writeFileSync(out, readFileSync(f, 'utf8').replaceAll('__KIT_TAG__', tag)); written++;
  console.log(`created  ${rel}`);
}
// An existing render.yml is kept, so it does not call the new SRT workflow yet: say what to add.
const renderYml = path.join(dest, '.github', 'workflows', 'render.yml');
if (existsSync(renderYml) && !readFileSync(renderYml, 'utf8').includes('srt.yml')) {
  console.log(`\nSRT subtitles: .github/workflows/render.yml already exists and was kept, so it does not run the SRT export before the render. To add it, put this job above \`render:\` and add \`needs: srt\` to the render job:
  srt:
    permissions: { contents: read }
    uses: ./.github/workflows/srt.yml
    secrets: inherit
Local renders: add "export:srt": "node kit/scripts/export_srt.mjs" to package.json scripts and run it before your render command. Needs a kit tag that contains scripts/export_srt.mjs (docs/ci-reuse.md, "SRT subtitles").`);
}
// An existing shorts.yml is kept too: say how to hook the loop check up after the shorts job.
const shortsYml = path.join(dest, '.github', 'workflows', 'shorts.yml');
if (existsSync(shortsYml) && !readFileSync(shortsYml, 'utf8').includes('loop-check.yml')) {
  console.log(`\nLoop check: .github/workflows/shorts.yml already exists and was kept, so it does not run the loop check after the shorts. To add it, put this job under \`jobs:\` (after \`shorts:\`):
  loop:
    needs: shorts
    permissions: { contents: read }
    uses: ./.github/workflows/loop-check.yml
    secrets: inherit
Local: add "check:loop": "node kit/scripts/loop_check.mjs" to package.json scripts and run it after a render. Needs a kit tag that contains scripts/loop_check.mjs (docs/ci-reuse.md, "Loop check").`);
}
const gm = path.join(dest, '.gitmodules');
if (!existsSync(gm)) writeFileSync(gm, `[submodule "kit"]\n\tpath = kit\n\turl = ${kitUrl}\n`);
console.log(`\n${written} file(s) written to ${dest}. The kit repo is private: three setup steps before the first run (details: docs/ci-reuse.md, "Private kit setup"):
  1. Kit repo -> Settings -> Actions -> General -> Access: "Accessible from repositories owned by the user" (workflows of your video repos can then call the kit's reusable workflows).
  2. github.com/settings/personal-access-tokens: new fine-grained token, repository access = ios-motion-kit only, permission Contents: Read-only.
  3. Video repo -> Settings -> Secrets and variables -> Actions: new secret KIT_TOKEN = that token (or: gh secret set KIT_TOKEN).
Then: git submodule add ${kitUrl} kit   (skip if .gitmodules already lists it)`);
