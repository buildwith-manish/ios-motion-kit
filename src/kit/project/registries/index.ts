import {EPISODE_SCENE_TYPES} from '../sceneTypes';
import {CHARTS_REGISTRY} from './charts';
import {INTRO_REGISTRY} from './intro';
import {LAYOUTS_REGISTRY} from './layouts';
import {MOTION_REGISTRY} from './motion';
import {PROPS_REGISTRY} from './props';
import {SKINS_REGISTRY} from './skins';
import {STYLES_REGISTRY} from './styles';
import {TYPE_REGISTRY} from './type';
import {REGISTRY_KINDS, type NameRegistry, type RegistryKind} from './types';

export * from './types';
export {CHARTS_REGISTRY, INTRO_REGISTRY, LAYOUTS_REGISTRY, MOTION_REGISTRY, PROPS_REGISTRY, SKINS_REGISTRY, STYLES_REGISTRY, TYPE_REGISTRY};

/** One file per part; each part only edits its own. */
export const REGISTRY_PARTS: readonly NameRegistry[] = [STYLES_REGISTRY, SKINS_REGISTRY, CHARTS_REGISTRY, LAYOUTS_REGISTRY, MOTION_REGISTRY, TYPE_REGISTRY, PROPS_REGISTRY, INTRO_REGISTRY];

/** All valid names for a kind, de-duplicated, in registration order. Scene types start with the built-in kit types. */
export const validNames = (kind: RegistryKind): string[] => {
  const base: readonly string[] = kind === 'sceneType' ? EPISODE_SCENE_TYPES : [];
  return [...new Set([...base, ...REGISTRY_PARTS.flatMap((p) => p[kind] ?? [])])];
};

export const REGISTRY: Readonly<Record<RegistryKind, string[]>> = Object.fromEntries(REGISTRY_KINDS.map((k) => [k, validNames(k)])) as Record<RegistryKind, string[]>;

const LABEL: Record<RegistryKind, string> = {look: 'look', skin: 'skin', layout: 'layout', sceneType: 'scene type', transition: 'transition', camera: 'camera', textStyle: 'text style', plate: 'plate', object: 'object', introVariant: 'intro variant'};

/** Error text for an unknown name, listing every valid value; undefined when the name is valid. */
export const unknownNameMessage = (kind: RegistryKind, value: string): string | undefined => {
  const names = validNames(kind);
  return names.includes(value) ? undefined : `unknown ${LABEL[kind]} \"${value}\" (valid: ${names.join(', ') || 'none registered yet'})`;
};
