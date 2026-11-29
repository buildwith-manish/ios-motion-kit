// Validates (and compiles) video.project.json: format, look, dataset ids vs data.manifest.json, scene types, binds, script lines.
//   node scripts/kit_project_check.mjs [--root .] [--project video.project.json] [--manifest data.manifest.json] [--strict] [--print]
// Exit 0 ok (UNKNOWN placeholders are listed as TODO and allowed unless --strict), 1 problems, 2 could not run.
import {loadEpisode, loadKit} from './kit_episode_lib.mjs';
import {resolve} from 'node:path';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const root = resolve(opt('--root', '.'));
const strict = argv.includes('--strict');
let kit; let ep;
try { kit = await loadKit(); ep = loadEpisode(root, opt('--project', 'video.project.json'), opt('--manifest', 'data.manifest.json')); } catch (e) { console.error(`could not run: ${e.message}`); process.exit(2); }

const ctx = {file: ep.file, manifest: ep.manifest, datasets: ep.datasets, scriptLineIds: ep.scriptLineIds};
const issues = kit.checkEpisode(ep.project, ctx);
const errors = issues.filter((i) => i.level === 'error');
const todos = issues.filter((i) => i.level === 'todo');
for (const i of issues) console.log(`${i.level === 'error' ? 'FAIL' : 'TODO'} ${i.file}: ${i.path}: ${i.message}`);
const layoutIssues = kit.checkLayouts ? kit.checkLayouts(ep.project, ep.file) : [];
for (const i of layoutIssues) console.log(`${i.level === 'error' ? 'FAIL' : 'WARN'} ${i.file}: ${i.path}: ${i.message}`);
errors.push(...layoutIssues.filter((i) => i.level === 'error'));
let compiled;
if (!issues.length) {
  try {
    compiled = kit.compileEpisode(ep.project, ctx);
    kit.layoutSceneSequence(compiled.scenes);
  } catch (e) {
    for (const i of e.issues ?? [{file: ep.file, path: 'scenes', message: e.message}]) console.log(`FAIL ${i.file}: ${i.path}: ${i.message}`);
    process.exit(1);
  }
  if (argv.includes('--print')) console.log(JSON.stringify(compiled.scenes, null, 2));
  console.log(`OK ${ep.file}: ${compiled.scenes.length} scenes, ${compiled.datasetIds.length} dataset(s), format ${ep.project.format}`);
}
if (errors.length || (strict && todos.length)) { console.log(`${errors.length} error(s), ${todos.length} placeholder(s)`); process.exit(1); }
if (todos.length) console.log(`${todos.length} placeholder(s) still to fill in (use --strict to fail on them)`);
