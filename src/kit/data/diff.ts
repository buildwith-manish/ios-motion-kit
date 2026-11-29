// What changed between two versions of a dataset, and which scenes show it. Pure (no I/O).
import {bindPaths, resolveBind} from '../project/bind';
import {percentChange, roundTo} from './derive';

export interface FigureChange {
  dataset: string;
  /** Dotted path, array items by index (`rows.2.value`), the same syntax `bind` uses. */
  path: string;
  /** Row label / name / id when the path is inside a row. */
  label?: string;
  kind: 'changed' | 'added' | 'removed';
  old?: unknown;
  new?: unknown;
  /** new - old for numbers. */
  delta?: number;
  /** Percent change for numbers (null when old is 0). */
  pct?: number | null;
}
export interface BoundChange {scene: string; field: string; expr: string; old: unknown; new: unknown; error?: string}
export interface DiffReport {
  dataset: string;
  changes: Array<FigureChange & {scenes: string[]}>;
  /** Scene fields whose resolved on-screen value differs (bind and derived binds). */
  bound: BoundChange[];
}
/** The parts of a project file the diff reads. */
export interface DiffProject {scenes: Array<{id: string; bind?: Record<string, string>; params?: Record<string, unknown>}>}

const isObj = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);
const nameOf = (v: unknown): string | undefined => (isObj(v) ? (['label', 'name', 'id'] as const).map((k) => v[k]).find((x) => typeof x === 'string') as string | undefined : undefined);

/** Every leaf of a JSON value: dotted path -> value, plus the label of the enclosing row. */
const leaves = (v: unknown, path = '', label?: string, out = new Map<string, {value: unknown; label?: string}>()): Map<string, {value: unknown; label?: string}> => {
  if (Array.isArray(v)) {
    if (!v.length && path) out.set(path, {value: [], label});
    v.forEach((x, i) => leaves(x, path ? `${path}.${i}` : String(i), nameOf(x) ?? label, out));
  } else if (isObj(v)) {
    const keys = Object.keys(v);
    if (!keys.length && path) out.set(path, {value: {}, label});
    keys.forEach((k) => leaves(v[k], path ? `${path}.${k}` : k, label, out));
  } else out.set(path, {value: v, label});
  return out;
};

export const diffDataset = (dataset: string, oldData: unknown, newData: unknown): FigureChange[] => {
  const a = leaves(oldData), b = leaves(newData);
  const out: FigureChange[] = [];
  const paths = [...new Set([...a.keys(), ...b.keys()])];
  for (const path of paths) {
    const x = a.get(path), y = b.get(path);
    if (x && y) {
      if (JSON.stringify(x.value) === JSON.stringify(y.value)) continue;
      const c: FigureChange = {dataset, path, label: y.label ?? x.label, kind: 'changed', old: x.value, new: y.value};
      if (typeof x.value === 'number' && typeof y.value === 'number') { c.delta = roundTo(y.value - x.value, 9); c.pct = percentChange(x.value, y.value, 1); }
      out.push(c);
    } else if (y) out.push({dataset, path, label: y.label, kind: 'added', new: y.value});
    else if (x) out.push({dataset, path, label: x.label, kind: 'removed', old: x.value});
  }
  return out;
};

const SLICE = /^\d*:\d*$/;
/** True when a bind leaf path (`ds.rows.5:10.value`) reads the changed path (or something under / over it). */
export const pathReads = (leaf: string, dataset: string, changed: string): boolean => {
  const [id, ...segs] = leaf.split('.');
  if (id !== dataset) return false;
  const c = changed.split('.');
  for (let i = 0; i < Math.min(segs.length, c.length); i++) {
    if (SLICE.test(segs[i]) && /^\d+$/.test(c[i])) {
      const [lo, hi] = segs[i].split(':');
      const n = Number(c[i]);
      if (n < (lo === '' ? 0 : Number(lo)) || (hi !== '' && n >= Number(hi))) return false;
    } else if (segs[i] !== c[i]) return false;
  }
  return true;
};

const exprsOf = (s: DiffProject['scenes'][number]): string[] => [
  ...Object.values(s.bind ?? {}),
  ...Object.values(s.params ?? {}).filter((v): v is string => typeof v === 'string' && /^[\w-]+\.|^\w+\(/.test(v)),
];

/** Ids of the project scenes that read `path` of `dataset` (directly, through a slice, or inside a derived call). */
export const scenesUsing = (project: DiffProject, dataset: string, path: string): string[] =>
  project.scenes.filter((s) => exprsOf(s).some((e) => bindPaths(e).some((leaf) => pathReads(leaf, dataset, path)))).map((s) => s.id);

export const diffReport = (dataset: string, oldData: unknown, newData: unknown, project?: DiffProject): DiffReport => {
  const changes = diffDataset(dataset, oldData, newData).map((c) => ({...c, scenes: project ? scenesUsing(project, dataset, c.path) : []}));
  const bound: BoundChange[] = [];
  for (const s of project?.scenes ?? []) {
    for (const [field, expr] of Object.entries(s.bind ?? {})) {
      if (!bindPaths(expr).some((l) => l.split('.')[0] === dataset)) continue;
      const o = resolveBind(expr, {[dataset]: oldData}), n = resolveBind(expr, {[dataset]: newData});
      const ov = o.ok ? o.value : undefined, nv = n.ok ? n.value : undefined;
      if (o.ok && n.ok && JSON.stringify(ov) === JSON.stringify(nv)) continue;
      bound.push({scene: s.id, field, expr, old: ov, new: nv, ...(!n.ok ? {error: n.error} : !o.ok ? {error: `old: ${o.error}`} : {})});
    }
  }
  return {dataset, changes, bound};
};

const show = (v: unknown): string => (typeof v === 'string' ? JSON.stringify(v) : JSON.stringify(v) ?? 'undefined');
const signed = (n: number): string => (n > 0 ? '+' : '') + String(n);

/** Plain-text report: one line per changed figure, then the on-screen (bound) values that moved. */
export const formatDiffReport = (r: DiffReport): string => {
  const lines = [`${r.dataset}: ${r.changes.length} change(s)`];
  for (const c of r.changes) {
    const name = c.label ? ` (${c.label})` : '';
    const body = c.kind === 'added' ? `added ${show(c.new)}` : c.kind === 'removed' ? `removed (was ${show(c.old)})` : `${show(c.old)} -> ${show(c.new)}${c.delta !== undefined ? ` (${signed(c.delta)}${c.pct != null ? `, ${signed(c.pct)}%` : ''})` : ''}`;
    lines.push(`  ${c.path}${name}: ${body}${c.scenes.length ? `  scenes: ${c.scenes.join(', ')}` : ''}`);
  }
  if (r.bound.length) {
    lines.push('on screen:');
    for (const b of r.bound) lines.push(`  ${b.scene}.${b.field} = ${b.expr}: ${show(b.old)} -> ${b.error ? `ERROR ${b.error}` : show(b.new)}`);
  }
  return lines.join('\n');
};
