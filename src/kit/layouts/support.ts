import {LAYOUT_FORMATS, LAYOUT_NAMES, type LayoutFormat, type LayoutIssue, type LayoutName} from './types';

const ALL: readonly LayoutFormat[] = LAYOUT_FORMATS;
const LONG: readonly LayoutFormat[] = ['long'];

/**
 * Which layout each scene type supports, and in which formats. `default` is always allowed and is not listed.
 * A scene type that is not listed has no layout variants yet (chart scenes adopt the slot API later).
 */
export const LAYOUT_SUPPORT: Readonly<Record<string, Readonly<Partial<Record<Exclude<LayoutName, 'default'>, readonly LayoutFormat[]>>>>> = {
  hook: {hero: ALL, fullBleed: ALL, stack: ALL},
  takeaway: {hero: ALL, fullBleed: ALL, stack: ALL},
  stat: {hero: ALL, split: ALL, fullBleed: ALL, stack: ALL, sidebar: LONG},
  comparison: {split: ALL, stack: ALL, fullBleed: ALL},
  ranking: {sidebar: LONG, stack: ALL, fullBleed: ALL},
  neededVsEarned: {sidebar: LONG, stack: ALL, fullBleed: ALL},
};

/** Scene types that have layout variants. */
export const LAYOUT_SCENE_TYPES: readonly string[] = Object.keys(LAYOUT_SUPPORT);

export const isLayoutName = (v: unknown): v is LayoutName => typeof v === 'string' && (LAYOUT_NAMES as readonly string[]).includes(v);

export interface LayoutResolution {
  /** The layout that is drawn: the requested one, or `default` after a fallback. */
  layout: LayoutName;
  /** Set when the request fell back to `default`. */
  issue?: LayoutIssue;
}

/**
 * Resolves a requested layout for a scene type and format. An unsupported combination falls back to `default` with a
 * warning (never throws); an undefined request or `default` is `default` with no warning.
 * @example resolveLayout('ranking', 'sidebar', 'shorts') // {layout: 'default', issue: {level: 'warn', ...}}
 */
export const resolveLayout = (sceneType: string, requested: unknown, format: LayoutFormat): LayoutResolution => {
  if (requested === undefined || requested === 'default') return {layout: 'default'};
  if (!isLayoutName(requested)) return {layout: 'default', issue: {level: 'warn', message: `unknown layout ${JSON.stringify(requested)} (valid: ${LAYOUT_NAMES.join(', ')}), using default`}};
  const table = LAYOUT_SUPPORT[sceneType];
  if (!table) return {layout: 'default', issue: {level: 'warn', message: `scene type "${sceneType}" has no layout variants yet, layout "${requested}" ignored, using default`}};
  const formats = table[requested as Exclude<LayoutName, 'default'>];
  if (!formats) return {layout: 'default', issue: {level: 'warn', message: `layout "${requested}" is not available for scene type "${sceneType}" (available: default, ${Object.keys(table).join(', ')}), using default`}};
  if (!formats.includes(format)) return {layout: 'default', issue: {level: 'warn', message: `layout "${requested}" for "${sceneType}" needs format ${formats.join(' or ')}, not ${format}, using default`}};
  return {layout: requested};
};

export interface LayoutCheckIssue {
  file: string;
  path: string;
  message: string;
  level: 'warn' | 'error';
}

const isObj = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * Project-level layout check (pure). `layout` may sit on the scene or in `props`. A layout that is not a string is an
 * error; an unsupported scene type / format combination is a warning (the scene renders with the default layout).
 * Unknown names are reported by `checkEpisode` through the registry, so they are skipped here.
 * Issues read `file: path: message` when printed.
 */
export const checkLayouts = (project: unknown, file: string): LayoutCheckIssue[] => {
  const out: LayoutCheckIssue[] = [];
  if (!isObj(project) || !Array.isArray(project.scenes)) return out;
  const format = (LAYOUT_FORMATS as readonly string[]).includes(String(project.format)) ? (project.format as LayoutFormat) : undefined;
  project.scenes.forEach((raw, i) => {
    if (!isObj(raw) || typeof raw.type !== 'string') return;
    const sites: [string, unknown][] = [[`scenes[${i}].layout`, raw.layout], [`scenes[${i}].props.layout`, isObj(raw.props) ? raw.props.layout : undefined]];
    for (const [path, value] of sites) {
      if (value === undefined) continue;
      if (typeof value !== 'string') { out.push({file, path, message: `layout must be a layout name string (valid: ${LAYOUT_NAMES.join(', ')})`, level: 'error'}); continue; }
      if (!isLayoutName(value) || !format) continue;
      const r = resolveLayout(raw.type, value, format);
      if (r.issue) out.push({file, path, message: r.issue.message, level: 'warn'});
    }
  });
  return out;
};
