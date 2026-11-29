import {resolveBind} from './bind';
import type {EpisodeLook, EpisodeFormat, EpisodeScene} from './types';

export const EPISODE_CANVAS: Record<EpisodeFormat, {fps: number; width: number; height: number}> = {
  shorts: {fps: 30, width: 1080, height: 1920},
  long: {fps: 30, width: 1920, height: 1080},
  square: {fps: 30, width: 1080, height: 1080},
};

export const EPISODE_LOOK_PRESETS: Record<EpisodeLook, {atmosphere: 'deep-ocean' | 'midnight-aurora' | 'graphite' | 'soft-light'; finish: 'off' | 'light' | 'full'}> = {
  ocean: {atmosphere: 'deep-ocean', finish: 'light'},
  aurora: {atmosphere: 'midnight-aurora', finish: 'light'},
  graphite: {atmosphere: 'graphite', finish: 'off'},
  paper: {atmosphere: 'soft-light', finish: 'off'},
};

/** Thrown by a preset when a parameter is wrong; `param` names the key under `params`. */
export class EpisodePresetError extends Error {
  readonly param: string;
  constructor(param: string, message: string) {
    super(message);
    this.name = 'EpisodePresetError';
    this.param = param;
  }
}

type Data = Readonly<Record<string, unknown>>;
export interface EpisodePreset {
  /** Parameter keys that must be present. */
  required: readonly string[];
  expand: (scene: EpisodeScene, datasets: Data) => EpisodeScene[];
}

const text = (p: Record<string, unknown>, key: string): string => {
  const v = p[key];
  if (typeof v !== 'string' || v.trim() === '') throw new EpisodePresetError(key, `"${key}" must be a non-empty string`);
  return v;
};
const optText = (p: Record<string, unknown>, key: string): string | undefined => (p[key] === undefined ? undefined : text(p, key));

/** Rows in rank order: `[{id, label, value}]`, value a finite number. */
const rowsAt = (p: Record<string, unknown>, key: string, datasets: Data, min: number): {path: string; rows: {id: string; label: string; value: number}[]} => {
  const path = text(p, key);
  const r = resolveBind(path, datasets);
  if (!r.ok) throw new EpisodePresetError(key, r.error);
  const rows = r.value;
  if (!Array.isArray(rows) || rows.length < min) throw new EpisodePresetError(key, `"${path}" must be an array of at least ${min} rows`);
  for (const [i, row] of rows.entries()) {
    const o = row as Record<string, unknown> | null;
    if (!o || typeof o.id !== 'string' || typeof o.label !== 'string' || typeof o.value !== 'number' || !Number.isFinite(o.value)) {
      throw new EpisodePresetError(key, `"${path}" row ${i} needs {id: string, label: string, value: number}`);
    }
  }
  return {path, rows: rows as {id: string; label: string; value: number}[]};
};

const withFormat = (props: Record<string, unknown>, format: string | undefined): Record<string, unknown> => (format ? {...props, format} : props);
const closing = (id: string, p: Record<string, unknown>): EpisodeScene[] => {
  const c = optText(p, 'closing');
  return c ? [{id: `${id}-close`, type: 'takeaway', duration: 3, props: {title: c}}] : [];
};

export const EPISODE_PRESETS: Record<string, EpisodePreset> = {
  /** Hook, then rank `count` down to 1 as one stat per row (rows in rank order, 1 = top). */
  'countdown-short': {
    required: ['title', 'rows'],
    expand: (s, d) => {
      const p = s.params ?? {};
      const title = text(p, 'title');
      const format = optText(p, 'format');
      const countRaw = p.count ?? 5;
      const {path, rows} = rowsAt(p, 'rows', d, 1);
      if (typeof countRaw !== 'number' || !Number.isInteger(countRaw) || countRaw < 1 || countRaw > Math.min(10, rows.length)) {
        throw new EpisodePresetError('count', `"count" must be an integer from 1 to ${Math.min(10, rows.length)}`);
      }
      const out: EpisodeScene[] = [{id: `${s.id}-hook`, type: 'hook', duration: 2.5, props: {title}}];
      for (let k = countRaw; k >= 1; k--) {
        out.push({id: `${s.id}-${k}`, type: 'stat', duration: 3.5, props: withFormat({title: `#${k}`, label: rows[k - 1].label}, format), bind: {value: `${path}.${k - 1}.value`}});
      }
      return [...out, ...closing(s.id, p)];
    },
  },
  /** Hook, then one value moving from `before` to `after` (bind paths to numbers). */
  'before-after': {
    required: ['title', 'label', 'before', 'after'],
    expand: (s, d) => {
      const p = s.params ?? {};
      const num = (key: string): string => {
        const path = text(p, key);
        const r = resolveBind(path, d);
        if (!r.ok) throw new EpisodePresetError(key, r.error);
        if (typeof r.value !== 'number' || !Number.isFinite(r.value)) throw new EpisodePresetError(key, `"${path}" is not a number`);
        return path;
      };
      const before = num('before');
      const after = num('after');
      return [
        {id: `${s.id}-hook`, type: 'hook', duration: 2.5, props: {title: text(p, 'title')}},
        {id: `${s.id}-change`, type: 'valueChange', duration: 5, props: withFormat({title: text(p, 'label'), label: text(p, 'label')}, optText(p, 'format')), bind: {from: before, to: after}},
        ...closing(s.id, p),
      ];
    },
  },
  /** Two recap cards: ranks 6 to 10, then the top 5 (rows in rank order, at least 10). */
  'top-10-recap': {
    required: ['title', 'rows'],
    expand: (s, d) => {
      const p = s.params ?? {};
      const title = text(p, 'title');
      const format = optText(p, 'format');
      const {path} = rowsAt(p, 'rows', d, 10);
      return [
        {id: `${s.id}-6-10`, type: 'recap', duration: 6, props: withFormat({title: `${title}: ranks 6 to 10`, top: 5, startRank: 6}, format), bind: {rows: `${path}.5:10`}},
        {id: `${s.id}-top5`, type: 'recap', duration: 6, props: withFormat({title: `${title}: top 5`, top: 5}, format), bind: {rows: `${path}.0:5`}},
        ...closing(s.id, p),
      ];
    },
  },
};
