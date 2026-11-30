import index from './assets.index.json';

/** Names and files of the topic plates and object cutouts (Release assets-v1, fetched into public/kit/assets/ by `npm run kit:fetch-assets`). */
export interface AssetEntry {
  name: string;
  file: string;
  size: readonly [number, number];
}

export type AssetKind = 'plate' | 'object';

const rows = (list: readonly {name: string; file: string; size: number[]}[]): AssetEntry[] => list.map((e) => ({name: e.name, file: e.file, size: [e.size[0], e.size[1]] as const}));

export const PLATES: readonly AssetEntry[] = rows(index.topics);
export const OBJECTS: readonly AssetEntry[] = rows(index.objects);
export const PLATE_NAMES: readonly string[] = PLATES.map((e) => e.name);
export const OBJECT_NAMES: readonly string[] = OBJECTS.map((e) => e.name);

/** Folder under the project's public/ dir that holds the fetched files (staticFile path). */
export const ASSET_ROOT = 'kit/assets';

const table = (kind: AssetKind): readonly AssetEntry[] => (kind === 'plate' ? PLATES : OBJECTS);

/** Entry for a name; throws an error that lists the valid names. */
export const assetEntry = (kind: AssetKind, name: string): AssetEntry => {
  const e = table(kind).find((x) => x.name === name);
  if (!e) throw new Error(`Unknown ${kind} "${name}" (valid: ${table(kind).map((x) => x.name).join(', ')})`);
  return e;
};

/** staticFile-relative path, e.g. kit/assets/topics/housing.jpg. */
export const assetPath = (kind: AssetKind, name: string): string => `${ASSET_ROOT}/${assetEntry(kind, name).file}`;

/** Message shown when a registered file is not on disk. */
export const missingAssetMessage = (kind: AssetKind, name: string): string =>
  `${kind} "${name}" is registered but ${assetPath(kind, name)} could not be loaded. Run "npm run kit:fetch-assets" (from a video repo: node <kit>/scripts/kit_assets_fetch.mjs --dest-root .), or render with photos="placeholder" for synthetic images.`;

export class MissingAssetError extends Error {
  constructor(readonly kind: AssetKind, readonly assetName: string) {
    super(missingAssetMessage(kind, assetName));
    this.name = 'MissingAssetError';
  }
}
