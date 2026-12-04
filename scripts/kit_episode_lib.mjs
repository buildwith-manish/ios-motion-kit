// Shared loader for the episode tools: bundles the pure project + sequence modules (Remotion stubbed), reads the project,
// manifest, dataset files and script line ids. No rendering, no network.
import {build} from 'esbuild';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, relative, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const kitRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export const loadKit = async () => {
  const out = resolve(kitRoot, 'node_modules/.cache/kit-episode');
  mkdirSync(out, {recursive: true});
  writeFileSync(resolve(out, 'entry.ts'), `export * from '${resolve(kitRoot, 'src/kit/project/index.ts')}'; export {layoutSceneSequence} from '${resolve(kitRoot, 'src/kit/scenes/sequence.ts')}';`);
  await build({
    entryPoints: [resolve(out, 'entry.ts')], outfile: resolve(out, 'bundle.mjs'), bundle: true, format: 'esm', platform: 'node', logLevel: 'error', resolveExtensions: ['.ts', '.tsx', '.js', '.jsx', '.json'],
    plugins: [{name: 'stub-remotion', setup: (b) => {
      b.onResolve({filter: /^remotion$/}, () => ({path: 'remotion', namespace: 'stub'}));
      b.onLoad({filter: /.*/, namespace: 'stub'}, () => ({contents: 'export const cancelRender=()=>{};export const continueRender=()=>{};export const delayRender=()=>0;export const staticFile=(f)=>"/"+f;export const interpolate=()=>0;export const spring=()=>0;export const useCurrentFrame=()=>0;export const useVideoConfig=()=>({});', loader: 'js'}));
    }}],
  });
  return import(`${pathToFileURL(resolve(out, 'bundle.mjs')).href}?t=${Date.now()}`);
};

/** Reads one JSON file; throws a short "could not run" message on a missing or invalid file. */
export const readJson = (file, label) => {
  if (!existsSync(file)) throw new Error(`${label} not found: ${file}`);
  try { return JSON.parse(readFileSync(file, 'utf8')); } catch (e) { throw new Error(`${label} is not valid JSON (${file}): ${e.message}`); }
};

/** Script line ids from `id,text` CSV or a JSON array of {id, text}; undefined for other formats. */
export const scriptLineIds = (file) => {
  if (!existsSync(file)) return undefined;
  const raw = readFileSync(file, 'utf8');
  if (file.endsWith('.json')) { try { const a = JSON.parse(raw); return Array.isArray(a) ? a.map((r) => String(r.id)) : undefined; } catch { return undefined; } }
  if (!file.endsWith('.csv')) return undefined;
  const ids = raw.split(/\r?\n/).filter((l) => l.trim()).map((l) => l.split(',')[0].trim().replace(/^"|"$/g, ''));
  return ids[0]?.toLowerCase() === 'id' ? ids.slice(1) : ids;
};

/** Everything the compiler needs for a project folder. */
export const loadEpisode = (root, projectName = 'video.project.json', manifestName = 'data.manifest.json') => {
  const projectFile = resolve(root, projectName);
  const project = readJson(projectFile, 'project file');
  const manifest = readJson(resolve(root, manifestName), 'data manifest');
  const datasets = {};
  for (const d of manifest.datasets ?? []) {
    if (typeof d.file === 'string' && d.file.endsWith('.json') && existsSync(resolve(root, d.file))) datasets[d.id] = readJson(resolve(root, d.file), `dataset ${d.id}`);
  }
  const lines = typeof project.script === 'string' ? scriptLineIds(resolve(root, project.script)) : undefined;
  return {project, manifest, datasets, scriptLineIds: lines, file: relative(process.cwd(), projectFile) || projectName};
};
