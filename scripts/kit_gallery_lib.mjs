// Bundles the pure gallery modules (matrix, style check, iOS rules) + style packs for Node. Remotion is stubbed (no rendering here).
import {build} from 'esbuild';
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve, dirname} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export const loadGallery = async () => {
  const out = resolve(root, 'node_modules/.cache/kit-gallery');
  mkdirSync(out, {recursive: true});
  writeFileSync(resolve(out, 'entry.ts'), `export * from '${resolve(root, 'src/kit/gallery/pure.ts')}'; export {STYLE_PACKS, themeFromPack} from '${resolve(root, 'src/kit/styles/index.ts')}';`);
  await build({
    entryPoints: [resolve(out, 'entry.ts')], outfile: resolve(out, 'bundle.mjs'), bundle: true, format: 'esm', platform: 'node', logLevel: 'error',
    plugins: [{name: 'stub-remotion', setup: (b) => {
      b.onResolve({filter: /^remotion$/}, () => ({path: 'remotion', namespace: 'stub'}));
      b.onLoad({filter: /.*/, namespace: 'stub'}, () => ({contents: 'export const cancelRender=()=>{};export const continueRender=()=>{};export const delayRender=()=>0;export const staticFile=(f)=>"/"+f;export const interpolate=()=>0;export const spring=()=>0;export const useCurrentFrame=()=>0;export const useVideoConfig=()=>({});', loader: 'js'}));
    }}],
  });
  return import(`${pathToFileURL(resolve(out, 'bundle.mjs')).href}?t=${Date.now()}`);
};
