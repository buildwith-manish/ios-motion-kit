import {sourceLine} from '../data/manifest';
import type {SceneDefinition} from '../scenes/types';
import {bindDatasetIds, resolveBind} from './bind';
import {resolvePackLook} from '../styles/build';
import type {PackOverrides} from '../styles/types';
import {EPISODE_CANVAS, EPISODE_LOOK_PRESETS, EPISODE_PRESETS, EpisodePresetError} from './presets';
import {EPISODE_NUMERIC_FIELDS, EPISODE_REQUIRED_FIELDS, EPISODE_REQUIRED_ONE_OF, EPISODE_SOURCE_SLOT_TYPES} from './sceneTypes';
import {checkEpisode} from './validate';
import {EpisodeError, type EpisodeContext, type EpisodeIssue, type EpisodeProject, type EpisodeScene} from './types';

export interface CompiledEpisode {
  name: string;
  canvas: {fps: number; width: number; height: number};
  atmosphere: 'deep-ocean' | 'midnight-aurora' | 'graphite' | 'soft-light';
  finish: 'off' | 'light' | 'full';
  /** Set only when `look` is a style pack: its name and overrides. Build the theme with `packTheme(project.look, canvas)`. */
  stylePack?: {name: string; overrides: PackOverrides};
  skin?: string;
  /** Echo of project.typeSystem; pass to applyTypeSystem(theme, typeSystem). */
  typeSystem?: 'ios';
  scenes: SceneDefinition[];
  /** Scene id -> its source line. */
  sourceLines: Record<string, string>;
  /** Script line id -> scene id. */
  lineMap: Record<string, string>;
  /** Dataset ids used, in first-use order. */
  datasetIds: string[];
}

const clone = <T>(v: T): T => (v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T));

/**
 * Project -> scenes. Pure and deterministic: the same project, manifest and data always give the same scenes.
 * Throws EpisodeError (file + JSON path per issue) on any error or UNKNOWN placeholder.
 */
export const compileEpisode = (project: unknown, ctx: EpisodeContext): CompiledEpisode => {
  const full: EpisodeContext = {...ctx, datasets: ctx.datasets ?? {}};
  const issues = checkEpisode(project, full);
  if (issues.length) throw new EpisodeError(issues);
  const p = project as EpisodeProject;
  const datasets = full.datasets ?? {};
  const out: EpisodeIssue[] = [];
  const fail = (path: string, message: string): void => void out.push({file: ctx.file, path, message, level: 'error'});

  const flat: {scene: EpisodeScene; path: string}[] = [];
  p.scenes.forEach((s, i) => {
    if (!s.preset) { flat.push({scene: s, path: `scenes[${i}]`}); return; }
    try {
      const parts = EPISODE_PRESETS[s.preset].expand(s, datasets);
      parts.forEach((part, k) => flat.push({scene: k === 0 && s.lines ? {...part, lines: s.lines} : part, path: `scenes[${i}]`}));
    } catch (e) {
      if (e instanceof EpisodePresetError) fail(`scenes[${i}].params.${e.param}`, e.message);
      else throw e;
    }
  });

  const scenes: SceneDefinition[] = [];
  const sourceLines: Record<string, string> = {};
  const lineMap: Record<string, string> = {};
  const datasetIds: string[] = [];
  const unslotted: string[] = [];
  const ids = new Set<string>();
  for (const {scene: s, path} of flat) {
    if (ids.has(s.id)) fail(`${path}.id`, `scene id "${s.id}" is used twice after preset expansion`);
    ids.add(s.id);
    const bound: Record<string, unknown> = {};
    const used: string[] = [...(s.sources ?? [])];
    for (const [field, bp] of Object.entries(s.bind ?? {})) {
      const r = resolveBind(bp, datasets);
      if (!r.ok) { fail(`${path}.bind.${field}`, r.error); continue; }
      if (EPISODE_NUMERIC_FIELDS.includes(field) && (typeof r.value !== 'number' || !Number.isFinite(r.value))) fail(`${path}.bind.${field}`, `"${bp}" must be a finite number`);
      bound[field] = clone(r.value);
      used.push(...bindDatasetIds(bp));
    }
    const scene = {id: s.id, type: s.type, duration: s.duration, ...clone(s.props ?? {}), ...bound} as Record<string, unknown>;
    if (typeof s.layout === 'string' && scene.layout === undefined) scene.layout = s.layout;
    const raw = s as unknown as Record<string, unknown>;
    if ((typeof raw.transition === 'string' || raw.transition === false) && scene.transition === undefined) scene.transition = raw.transition;
    if (typeof raw.camera === 'string' && scene.cameraMove === undefined) scene.cameraMove = raw.camera;
    if (typeof raw.motionTier === 'string' && scene.motionTier === undefined) scene.motionTier = raw.motionTier;
    for (const k of ['plate', 'object'] as const) if (!(k === 'object' && s.type === 'device') && raw[k] !== undefined && scene[k] === undefined) scene[k] = clone(raw[k]);
    for (const f of EPISODE_REQUIRED_FIELDS[String(s.type)] ?? []) if (scene[f] === undefined) fail(`${path}.props.${f}`, `scene "${s.id}" (${String(s.type)}) is missing "${f}"`);
    const oneOf = EPISODE_REQUIRED_ONE_OF[String(s.type)] ?? [];
    if (oneOf.length && !oneOf.some((f) => scene[f] !== undefined)) fail(`${path}.props.${oneOf[0]}`, `scene "${s.id}" (${String(s.type)}) needs one of ${oneOf.map((f) => `"${f}"`).join(' or ')}`);
    if (String(s.type) === 'intro' && scene.channelPack === undefined) scene.channelPack = clone(p.channelPack);
    const sceneSkin = (s as {skin?: string}).skin ?? p.skin;
    if (sceneSkin && scene.skin === undefined && String(s.type) === 'chartHeadline') scene.skin = sceneSkin;
    const sourceIds = [...new Set(used)];
    for (const id of sourceIds) if (!datasetIds.includes(id)) datasetIds.push(id);
    if (sourceIds.length) {
      const line = sourceLine(sourceIds, ctx.manifest);
      sourceLines[s.id] = line;
      if (EPISODE_SOURCE_SLOT_TYPES.includes(String(s.type))) { if (scene.source === undefined) scene.source = line; }
      else if (!unslotted.includes(line)) unslotted.push(line);
    }
    for (const l of s.lines ?? []) lineMap[l] = s.id;
    scenes.push(scene as unknown as SceneDefinition);
  }
  if (out.length) throw new EpisodeError(out);

  if (unslotted.length && p.autoSources !== false) {
    const sourcesScene = {id: 'sources', type: 'method', title: 'Sources', bullets: unslotted.map((l) => l.replace(/^Source: /, '')), duration: Math.min(8, 3 + unslotted.length)} as unknown as SceneDefinition;
    const last = scenes[scenes.length - 1];
    if (last && last.type === 'endCard') scenes.splice(scenes.length - 1, 0, sourcesScene);
    else scenes.push(sourcesScene);
  }
  const pack = resolvePackLook(p.look);
  const look = pack ? {atmosphere: pack.pack.appearance === 'light' ? ('soft-light' as const) : ('graphite' as const), finish: 'off' as const} : EPISODE_LOOK_PRESETS[p.look as keyof typeof EPISODE_LOOK_PRESETS];
  return {name: p.name, canvas: {...EPISODE_CANVAS[p.format]}, atmosphere: look.atmosphere, finish: look.finish, ...(pack ? {stylePack: {name: pack.pack.name, overrides: pack.overrides}} : {}), ...(p.skin ? {skin: p.skin} : {}), ...(p.typeSystem === 'ios' ? {typeSystem: 'ios' as const} : {}), scenes, sourceLines, lineMap, datasetIds};
};

/** Like compileEpisode, but a project that is not ready (UNKNOWN placeholders, missing data) yields a one-scene "incomplete" draft listing the issues, so Studio still opens. */
export const compileEpisodeOrDraft = (project: unknown, ctx: EpisodeContext): CompiledEpisode & {draft: boolean; issues: EpisodeIssue[]} => {
  try {
    return {...compileEpisode(project, ctx), draft: false, issues: []};
  } catch (e) {
    if (!(e instanceof EpisodeError)) throw e;
    const pr = (project ?? {}) as Partial<EpisodeProject>;
    const format = pr.format && pr.format in EPISODE_CANVAS ? pr.format : 'long';
    const look = EPISODE_LOOK_PRESETS[typeof pr.look === 'string' && pr.look in EPISODE_LOOK_PRESETS ? (pr.look as keyof typeof EPISODE_LOOK_PRESETS) : 'ocean'];
    const bullets = e.issues.slice(0, 6).map((i) => `${i.path}: ${i.message}`);
    const scene = {id: 'incomplete', type: 'method', title: 'Project incomplete', bullets, duration: 6} as unknown as SceneDefinition;
    return {name: String(pr.name ?? ''), canvas: {...EPISODE_CANVAS[format]}, atmosphere: look.atmosphere, finish: look.finish, scenes: [scene], sourceLines: {}, lineMap: {}, datasetIds: [], draft: true, issues: [...e.issues]};
  }
};
