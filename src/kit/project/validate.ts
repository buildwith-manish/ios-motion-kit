import {bindDatasetId, bindDatasetIds, resolveBind} from './bind';
import {EPISODE_PRESETS} from './presets';
import {
  EPISODE_DEVICE_OBJECTS, EPISODE_MORPH_KINDS, EPISODE_REQUIRED_FIELDS, EPISODE_REQUIRED_ONE_OF, EPISODE_SCENE_ARRAY_BOOLEAN_FIELDS,
  EPISODE_SCENE_NUMERIC_RANGES, EPISODE_SCENE_TIME_FIELDS,
} from './sceneTypes';
import {checkPropsDensity} from '../styles/density';
import {resolvePackLook, validateLook} from '../styles/build';
import {unknownNameMessage, validNames, type RegistryKind} from './registries';
import {validateMotionOptions} from '../transitions/personality';
import {validateChannelPack} from '../brand/channelPack';
import {validateIntroSpec} from '../intro/pure';
import {validateTypeSystem} from '../type/validate';
import {dotGridValidationIssues} from '../charts/dotGrid';
import {appScreenValidationIssues} from '../device/appScreen';
import {EPISODE_FORMATS, EPISODE_LOOKS, type EpisodeContext, type EpisodeIssue} from './types';

const UNKNOWN = /\bUNKNOWN\b/;
const isObj = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);
const strArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

/** Validates a parsed `video.project.json`. Pure; every issue names the file and the JSON path. Empty result = valid. */
export const checkEpisode = (project: unknown, ctx: EpisodeContext): EpisodeIssue[] => {
  const issues: EpisodeIssue[] = [];
  const add = (path: string, message: string, level: EpisodeIssue['level'] = 'error'): void => void issues.push({file: ctx.file, path, message, level});
  const ids = new Set(ctx.manifest.datasets.map((d) => d.id));
  const knownId = (id: string, path: string): boolean => {
    if (ids.has(id)) return true;
    add(path, `dataset id "${id}" is not in data.manifest.json (known: ${[...ids].join(', ') || 'none'})`);
    return false;
  };
  /** UNKNOWN placeholders anywhere in a value become `todo` issues. */
  const walk = (v: unknown, path: string): void => {
    if (typeof v === 'string') { if (UNKNOWN.test(v)) add(path, 'placeholder UNKNOWN: fill it in', 'todo'); }
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
    else if (isObj(v)) for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
  };

  if (!isObj(project)) { add('$', 'project must be a JSON object'); return issues; }
  if (project.version !== 1) add('version', 'version must be 1');
  if (typeof project.name !== 'string' || !project.name.trim()) add('name', 'name must be a non-empty string');
  if (!EPISODE_FORMATS.includes(project.format as never)) add('format', `format must be one of ${EPISODE_FORMATS.join(', ')}`);
  for (const i of validateLook(project.look, EPISODE_LOOKS)) add(i.path, i.message);
  for (const i of validateTypeSystem(project.typeSystem, ctx.file)) add(i.path, i.message);
  const packLook = resolvePackLook(project.look);
  const nameAt = (kind: RegistryKind, value: unknown, path: string): void => {
    if (typeof value !== 'string') return;
    const m = unknownNameMessage(kind, value);
    if (m) add(path, m);
  };
  nameAt('skin', project.skin, 'skin');
  if (project.channelPack !== undefined) {
    if (!isObj(project.channelPack)) add('channelPack', 'channelPack must be an object');
    else for (const m of validateChannelPack(project.channelPack as never)) add('channelPack', m);
  }
  if (project.script !== undefined && typeof project.script !== 'string') add('script', 'script must be a file path string');
  if (project.autoSources !== undefined && typeof project.autoSources !== 'boolean') add('autoSources', 'autoSources must be true or false');
  if (project.datasets !== undefined) {
    if (!strArray(project.datasets)) add('datasets', 'datasets must be an array of dataset ids');
    else project.datasets.forEach((id, i) => { if (!UNKNOWN.test(id)) knownId(id, `datasets[${i}]`); });
  }
  walk(project.datasets, 'datasets');

  if (!Array.isArray(project.scenes) || project.scenes.length === 0) { add('scenes', 'scenes must be a non-empty array'); return issues; }
  const seen = new Set<string>();
  const claimed = new Map<string, string>();
  const lineIds = ctx.scriptLineIds ? new Set(ctx.scriptLineIds) : undefined;
  const checkSceneTime = (value: unknown, field: string, path: string, duration: unknown): void => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      add(path, `${field} must be a finite, non-negative number of seconds`);
    } else if (typeof duration === 'number' && Number.isFinite(duration) && value >= duration) {
      add(path, `${field} (${value}) must be earlier than duration (${duration})`);
    }
  };
  project.scenes.forEach((raw, i) => {
    const p = `scenes[${i}]`;
    if (!isObj(raw)) { add(p, 'scene must be an object'); return; }
    if (typeof raw.id !== 'string' || !raw.id.trim()) add(`${p}.id`, 'id must be a non-empty string');
    else if (seen.has(raw.id)) add(`${p}.id`, `duplicate scene id "${raw.id}"`);
    else seen.add(raw.id);
    const hasType = raw.type !== undefined;
    const hasPreset = raw.preset !== undefined;
    if (hasType === hasPreset) add(p, 'a scene needs exactly one of "type" and "preset"');
    if (hasType) {
      if (typeof raw.type !== 'string') add(`${p}.type`, `unknown scene type "${String(raw.type)}" (known: ${validNames('sceneType').join(', ')})`);
      else if (unknownNameMessage('sceneType', raw.type)) add(`${p}.type`, `unknown scene type "${raw.type}" (known: ${validNames('sceneType').join(', ')})`);
      if (typeof raw.duration !== 'number' || !Number.isFinite(raw.duration) || raw.duration <= 0) add(`${p}.duration`, 'duration must be a positive number of seconds');
    }
    if (hasType && typeof raw.type === 'string' && EPISODE_REQUIRED_FIELDS[raw.type]) {
      const have = new Set([...Object.keys(isObj(raw.props) ? raw.props : {}), ...Object.keys(isObj(raw.bind) ? raw.bind : {})]);
      for (const f of EPISODE_REQUIRED_FIELDS[raw.type]) if (!have.has(f)) add(`${p}.props.${f}`, `scene type "${raw.type}" needs "${f}" (in props or bind)`);
      const oneOf = EPISODE_REQUIRED_ONE_OF[raw.type];
      if (oneOf && !oneOf.some((f) => have.has(f))) add(`${p}.props.${oneOf[0]}`, `scene type "${raw.type}" needs one of ${oneOf.map((f) => `"${f}"`).join(' or ')} (in props or bind)`);
    }
    if (hasPreset) {
      const preset = typeof raw.preset === 'string' ? EPISODE_PRESETS[raw.preset] : undefined;
      if (!preset) add(`${p}.preset`, `unknown preset "${String(raw.preset)}" (known: ${Object.keys(EPISODE_PRESETS).join(', ')})`);
      else {
        const params = isObj(raw.params) ? raw.params : {};
        if (raw.params !== undefined && !isObj(raw.params)) add(`${p}.params`, 'params must be an object');
        for (const key of preset.required) if (params[key] === undefined) add(`${p}.params.${key}`, `preset "${String(raw.preset)}" needs "${key}"`);
        let idsOk = true;
        for (const [k, v] of Object.entries(params)) {
          if (typeof v === 'string' && /^[\w-]+\./.test(v) && !UNKNOWN.test(v) && !['title', 'label', 'closing'].includes(k) && !knownId(bindDatasetId(v), `${p}.params.${k}`)) idsOk = false;
        }
        if (ctx.datasets && idsOk && preset.required.every((key) => params[key] !== undefined) && !UNKNOWN.test(JSON.stringify(params))) {
          try { preset.expand({id: String(raw.id), preset: String(raw.preset), params}, ctx.datasets); } catch (e) {
            if (e instanceof Error && 'param' in e) add(`${p}.params.${String((e as {param: string}).param)}`, e.message);
            else throw e;
          }
        }
      }
    }
    if (raw.props !== undefined && !isObj(raw.props)) add(`${p}.props`, 'props must be an object');
    const sceneTimeFields = typeof raw.type === 'string' ? EPISODE_SCENE_TIME_FIELDS[raw.type] ?? [] : [];
    const props = isObj(raw.props) ? raw.props : {};
    const binds = isObj(raw.bind) ? raw.bind : {};
    if (raw.type === 'dotGrid') {
      for (const issue of dotGridValidationIssues(props, `${p}.props`)) add(issue.path, issue.message);
    }
    if (raw.type === 'device') {
      if (props.object !== undefined && !EPISODE_DEVICE_OBJECTS.includes(props.object as never)) {
        add(`${p}.props.object`, `object must be one of ${EPISODE_DEVICE_OBJECTS.join(', ')}`);
      }
      for (const issue of appScreenValidationIssues(props, `${p}.props`, typeof raw.duration === 'number' ? raw.duration : undefined)) {
        add(issue.path, issue.message);
      }
    }
    const numericRanges = typeof raw.type === 'string' ? EPISODE_SCENE_NUMERIC_RANGES[raw.type] : undefined;
    if (numericRanges) for (const [field, range] of Object.entries(numericRanges)) {
      const value = props[field];
      if (value !== undefined && (typeof value !== 'number' || !Number.isFinite(value) || value < range.min || value > range.max)) {
        add(`${p}.props.${field}`, `${field} must be between ${range.min} and ${range.max}${range.unit ? ` ${range.unit}` : ''}`);
      }
    }
    const arrayBooleanFields = typeof raw.type === 'string' ? EPISODE_SCENE_ARRAY_BOOLEAN_FIELDS[raw.type] : undefined;
    if (arrayBooleanFields) for (const [arrayField, nestedFields] of Object.entries(arrayBooleanFields)) {
      const values = props[arrayField];
      if (Array.isArray(values)) values.forEach((entry, index) => {
        if (!isObj(entry)) return;
        for (const nestedField of nestedFields) {
          if (entry[nestedField] !== undefined && typeof entry[nestedField] !== 'boolean') {
            add(`${p}.props.${arrayField}[${index}].${nestedField}`, `${nestedField} must be a boolean`);
          }
        }
      });
    }
    if (props.morph !== undefined) {
      if (!isObj(props.morph)) add(`${p}.props.morph`, 'morph must be an object');
      else if (props.morph.kind !== undefined && !EPISODE_MORPH_KINDS.includes(props.morph.kind as never)) {
        add(`${p}.props.morph.kind`, `kind must be one of ${EPISODE_MORPH_KINDS.join(', ')}`);
      }
    }
    for (const field of sceneTimeFields) {
      if (props[field] !== undefined && binds[field] === undefined) checkSceneTime(props[field], field, `${p}.props.${field}`, raw.duration);
    }
    // Named selections (a string value); object/boolean values such as the existing `transition` are not names.
    for (const kind of ['layout', 'transition', 'camera', 'textStyle', 'skin'] as const) {
      nameAt(kind, raw[kind], `${p}.${kind}`);
      if (isObj(raw.props)) nameAt(kind, raw.props[kind], `${p}.props.${kind}`);
    }
    for (const kind of ['plate', 'object'] as const) {
      if (kind === 'object' && raw.type === 'device') continue; // device scenes: object = lockScreen | walletCard
      for (const [bag, prefix] of [[raw, p], [isObj(raw.props) ? raw.props : {}, `${p}.props`]] as const) {
        const v = bag[kind];
        if (typeof v === 'string') nameAt(kind, v, `${prefix}.${kind}`);
        else if (isObj(v)) nameAt(kind, v.name, `${prefix}.${kind}.name`);
      }
    }
    if (raw.type === 'intro') {
      const props = isObj(raw.props) ? raw.props : {};
      nameAt('introVariant', props.variant, `${p}.props.variant`);
      const where: Record<string, string> = {variant: 'props.variant', duration: 'duration', hitAt: 'props.hitAt'};
      for (const e of validateIntroSpec({variant: undefined, duration: raw.duration, hitAt: props.hitAt}, '$')) {
        const m = /^intro: \$\.(\w+): (.*)$/.exec(e);
        if (m) add(`${p}.${where[m[1]] ?? m[1]}`, m[2]);
      }
      if (typeof props.hitAt === 'number' && typeof raw.duration === 'number' && props.hitAt >= raw.duration) add(`${p}.props.hitAt`, `hitAt (${props.hitAt}) must be earlier than duration (${raw.duration})`);
      if (!isObj(project.channelPack)) add(`${p}`, 'scene type \"intro\" needs \"channelPack\" in the project file');
    }
    for (const m of validateMotionOptions(raw, p)) add(m.path, m.message);
    nameAt('camera', raw.cameraMove, `${p}.cameraMove`);
    if (packLook && isObj(raw.props)) for (const m of checkPropsDensity(raw.props, packLook.pack.density)) add(`${p}.props`, m);
    if (raw.bind !== undefined) {
      if (!isObj(raw.bind)) add(`${p}.bind`, 'bind must be an object of field -> "datasetId.path"');
      else for (const [field, path] of Object.entries(raw.bind)) {
        const bp = `${p}.bind.${field}`;
        if (typeof path !== 'string' || !path) { add(bp, 'bind path must be a string like "rent.rows.0.value"'); continue; }
        if (UNKNOWN.test(path)) continue;
        if (!bindDatasetIds(path).every((id) => knownId(id, bp))) continue;
        if (ctx.datasets) {
          const r = resolveBind(path, ctx.datasets);
          if (!r.ok) add(bp, r.error);
          else if (sceneTimeFields.includes(field)) checkSceneTime(r.value, field, bp, raw.duration);
        }
      }
    }
    if (raw.sources !== undefined) {
      if (!strArray(raw.sources)) add(`${p}.sources`, 'sources must be an array of dataset ids');
      else raw.sources.forEach((id, k) => { if (!UNKNOWN.test(id)) knownId(id, `${p}.sources[${k}]`); });
    }
    if (raw.lines !== undefined) {
      if (!strArray(raw.lines)) add(`${p}.lines`, 'lines must be an array of script line ids');
      else raw.lines.forEach((l, k) => {
        if (lineIds && !lineIds.has(l) && !UNKNOWN.test(l)) add(`${p}.lines[${k}]`, `script line "${l}" is not in the script file`);
        const prev = claimed.get(l);
        if (prev !== undefined) add(`${p}.lines[${k}]`, `script line "${l}" is already used by ${prev}`);
        else claimed.set(l, p);
      });
    }
    walk(raw.props, `${p}.props`);
    walk(raw.params, `${p}.params`);
    walk(raw.bind, `${p}.bind`);
    walk(raw.lines, `${p}.lines`);
  });
  return issues;
};
