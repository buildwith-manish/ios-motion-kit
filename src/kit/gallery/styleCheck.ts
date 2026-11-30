import {unknownNameMessage, type RegistryKind} from '../project/registries';

/** `kit:style-check`: look, skin, layout and type usage of one video.project.json. Pure; names come from the registry (P1). */
export interface StyleIssue {
  level: 'error' | 'warn';
  file: string;
  path: string;
  message: string;
}

/** More than this many packs / skins in one video is a warning: one look per video is what keeps a channel recognisable. */
export const STYLE_LIMITS = {maxPacks: 1, maxSkins: 2} as const;

const HEX_WHOLE = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const HEX_IN_TEXT = /#[0-9a-f]{6}(?:[0-9a-f]{2})?\b/i;
const COLOR_FN = /^\s*(?:rgba?|hsla?|hwb|oklch|oklab|lab|lch)\(/i;

/** True for a raw colour value (#hex, rgb(), hsl(), ...); theme tokens and names are not colours. */
export const isHardCodedColor = (v: string): boolean => HEX_WHOLE.test(v.trim()) || COLOR_FN.test(v) || HEX_IN_TEXT.test(v);

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Paths of every hard-coded colour string in a JSON value. */
export const findHardCodedColors = (value: unknown, path = ''): string[] => {
  if (typeof value === 'string') return isHardCodedColor(value) ? [path || '(root)'] : [];
  if (Array.isArray(value)) return value.flatMap((v, i) => findHardCodedColors(v, `${path}[${i}]`));
  if (isObj(value)) return Object.entries(value).flatMap(([k, v]) => findHardCodedColors(v, path ? `${path}.${k}` : k));
  return [];
};

const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);

/** Looks, skins, layouts and text styles with the JSON path each was written at. */
export const collectStyleUsage = (project: Record<string, unknown>) => {
  const looks: {name: string; path: string}[] = [];
  const skins: {name: string; path: string}[] = [];
  const layouts: {name: string; path: string}[] = [];
  const textStyles: {name: string; path: string}[] = [];
  const plates: {name: string; path: string}[] = [];
  const objects: {name: string; path: string}[] = [];
  const look = project.look;
  if (typeof look === 'string') looks.push({name: look, path: 'look'});
  else if (isObj(look) && typeof look.extends === 'string') looks.push({name: look.extends, path: 'look.extends'});
  if (str(project.skin)) skins.push({name: project.skin as string, path: 'skin'});
  const scenes = Array.isArray(project.scenes) ? project.scenes : [];
  scenes.forEach((raw, i) => {
    if (!isObj(raw)) return;
    const p = `scenes[${i}]`;
    for (const [bag, prefix] of [[raw, p], [isObj(raw.props) ? raw.props : {}, `${p}.props`]] as const) {
      if (str(bag.look)) looks.push({name: bag.look as string, path: `${prefix}.look`});
      if (str(bag.skin)) skins.push({name: bag.skin as string, path: `${prefix}.skin`});
      if (str(bag.layout)) layouts.push({name: bag.layout as string, path: `${prefix}.layout`});
      if (str(bag.textStyle)) textStyles.push({name: bag.textStyle as string, path: `${prefix}.textStyle`});
      for (const [kind, list] of [['plate', plates], ['object', objects]] as const) {
        if (kind === 'object' && raw.type === 'device') continue; // device scenes: object = lockScreen | walletCard
        const v = bag[kind];
        if (str(v)) list.push({name: v as string, path: `${prefix}.${kind}`});
        else if (isObj(v) && str(v.name)) list.push({name: v.name as string, path: `${prefix}.${kind}.name`});
      }
    }
  });
  return {looks, skins, layouts, textStyles, plates, objects};
};

export const styleCheck = (project: unknown, file: string): StyleIssue[] => {
  const out: StyleIssue[] = [];
  if (!isObj(project)) return [{level: 'error', file, path: '(root)', message: 'project must be a JSON object'}];
  const u = collectStyleUsage(project);
  const names = (kind: RegistryKind, list: {name: string; path: string}[]) => {
    for (const e of list) {
      const m = unknownNameMessage(kind, e.name);
      if (m && !(kind === 'layout' && e.name === 'default')) out.push({level: 'error', file, path: e.path, message: m});
    }
  };
  names('look', u.looks); names('skin', u.skins); names('layout', u.layouts); names('textStyle', u.textStyles);
  names('plate', u.plates); names('object', u.objects);
  if (project.typeSystem !== undefined && project.typeSystem !== 'ios') out.push({level: 'error', file, path: 'typeSystem', message: `unknown type system ${JSON.stringify(project.typeSystem)} (valid: ios)`});
  const packs = [...new Set(u.looks.map((l) => l.name))];
  if (packs.length > STYLE_LIMITS.maxPacks) out.push({level: 'warn', file, path: 'look', message: `mixes ${packs.length} packs (${packs.join(', ')}): use one pack per video; switch appearance with one pack instead`});
  const skins = [...new Set(u.skins.map((s) => s.name))];
  if (skins.length > STYLE_LIMITS.maxSkins) out.push({level: 'warn', file, path: 'skin', message: `uses ${skins.length} skins (${skins.join(', ')}): at most ${STYLE_LIMITS.maxSkins} per video`});
  for (const path of findHardCodedColors(project)) out.push({level: 'warn', file, path, message: 'hard-coded colour: pick a pack or a look override instead of a raw colour value'});
  return out;
};
