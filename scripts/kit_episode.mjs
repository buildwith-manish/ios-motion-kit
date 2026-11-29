// Episode project tool.
//   node scripts/kit_episode.mjs new <name> [--dir <parent folder>] [--format shorts|long|square]   create <parent>/<slug>/ from templates/episode
//   node scripts/kit_episode.mjs build [--root .]   write data/datasets.bundle.json (the manifest's JSON datasets, for the Remotion Root)
// No network. `new` never overwrites an existing file.
import {existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync} from 'node:fs';
import {dirname, join, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadEpisode} from './kit_episode_lib.mjs';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const cmd = argv[0];
const usage = 'usage: kit:episode -- new <name> [--dir <parent>] [--format shorts|long|square] | build [--root .]';

if (cmd === 'new') {
  const name = argv[1];
  const format = opt('--format', 'shorts');
  if (!name || name.startsWith('--')) { console.error(usage); process.exit(2); }
  if (!/^[A-Za-z][A-Za-z0-9 _-]*$/.test(name)) { console.error('name must start with a letter and use letters, digits, spaces, "-" or "_"'); process.exit(2); }
  if (!['shorts', 'long', 'square'].includes(format)) { console.error('--format must be shorts, long or square'); process.exit(2); }
  const slug = name.split(/[\s_-]+/).filter(Boolean).map((w) => w.toLowerCase()).join('-');
  const src = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'templates', 'episode');
  const dest = resolve(opt('--dir', '.'), slug);
  const walk = (dir) => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));
  let written = 0;
  for (const f of walk(src)) {
    const rel = relative(src, f);
    const out = join(dest, rel);
    if (existsSync(out)) { console.log(`kept     ${rel}`); continue; }
    mkdirSync(dirname(out), {recursive: true});
    writeFileSync(out, readFileSync(f, 'utf8').replaceAll('__NAME__', name).replaceAll('__FORMAT__', format));
    written++;
    console.log(`created  ${rel}`);
  }
  console.log(`\n${written} file(s) in ${dest}. Every UNKNOWN is yours to fill: add datasets under data/ + data.manifest.json, then run:\n  npm run kit:project-check -- --root ${relative(process.cwd(), dest) || '.'}`);
} else if (cmd === 'build') {
  const root = resolve(opt('--root', '.'));
  let ep;
  try { ep = loadEpisode(root); } catch (e) { console.error(`could not run: ${e.message}`); process.exit(2); }
  mkdirSync(join(root, 'data'), {recursive: true});
  const out = join(root, 'data', 'datasets.bundle.json');
  writeFileSync(out, `${JSON.stringify(ep.datasets, null, 2)}\n`);
  console.log(`wrote ${relative(process.cwd(), out)} (${Object.keys(ep.datasets).length} dataset(s))`);
} else { console.error(usage); process.exit(2); }
