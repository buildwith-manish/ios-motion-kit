// Validates the look / skin / layout / type usage of video project files and warns about inconsistent styling.
//   node scripts/kit_style_check.mjs [--project video.project.json ...] [--strict]
// Errors (exit 1): unknown look, skin, layout, text style or type system (the message lists the valid values).
// Warnings: more than one pack, more than 2 skins, hard-coded colours. --strict turns warnings into failures. Exit 2: could not run.
import {existsSync, readFileSync} from 'node:fs';
import {loadGallery} from './kit_gallery_lib.mjs';

const argv = process.argv.slice(2);
const files = argv.flatMap((a, i) => (a === '--project' ? [argv[i + 1]] : []));
const strict = argv.includes('--strict');
if (!files.length) files.push('video.project.json');
let kit;
try { kit = await loadGallery(); } catch (e) { console.error(`could not run: ${e.message}`); process.exit(2); }
let errors = 0, warns = 0;
for (const file of files) {
  if (!existsSync(file)) { console.error(`could not run: ${file} not found`); process.exit(2); }
  let project;
  try { project = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { console.log(`FAIL ${file}: (root): not valid JSON (${e.message})`); errors++; continue; }
  const issues = kit.styleCheck(project, file);
  for (const i of issues) console.log(`${i.level === 'error' ? 'FAIL' : 'WARN'} ${i.file}: ${i.path}: ${i.message}`);
  errors += issues.filter((i) => i.level === 'error').length;
  warns += issues.filter((i) => i.level === 'warn').length;
  if (!issues.length) console.log(`OK ${file}: style usage is consistent`);
}
if (errors || (strict && warns)) { console.log(`${errors} error(s), ${warns} warning(s)`); process.exit(1); }
if (warns) console.log(`${warns} warning(s) (use --strict to fail on them)`);
