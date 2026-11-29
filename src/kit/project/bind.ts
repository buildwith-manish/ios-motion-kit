export type EpisodeResolved = {ok: true; value: unknown} | {ok: false; error: string};

import {difference, percentChange, rankOf, share, total} from '../data/derive';

/** A parsed bind expression: a dataset path, a number, or a derived call such as `pct(a.x, b.y, 1)`. */
export type BindExpr = {kind: 'path'; path: string} | {kind: 'num'; value: number} | {kind: 'call'; fn: string; args: BindExpr[]};

const splitArgs = (s: string): string[] => {
  const out: string[] = [];
  let depth = 0, cur = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  if (cur.trim() !== '' || out.length) out.push(cur.trim());
  return out;
};

/** Parses a bind string. Plain `dataset.path` stays a path; `fn(arg, ...)` is a derived call (diff, pct, rank, total, share). */
export const parseBind = (expr: string, inCall = false): BindExpr => {
  const t = expr.trim();
  const m = /^([a-zA-Z]\w*)\((.*)\)$/s.exec(t);
  if (m) return {kind: 'call', fn: m[1], args: splitArgs(m[2]).map((a) => parseBind(a, true))};
  if (inCall && /^-?\d+(\.\d+)?$/.test(t)) return {kind: 'num', value: Number(t)};
  return {kind: 'path', path: t};
};

/** Every dataset path an expression reads (plain paths and call arguments, nested calls included). */
export const bindPaths = (expr: string): string[] => {
  const walk = (e: BindExpr): string[] => (e.kind === 'path' ? [e.path] : e.kind === 'call' ? e.args.flatMap(walk) : []);
  return walk(parseBind(expr));
};

/** All dataset ids a bind expression reads, in order, without repeats. */
export const bindDatasetIds = (expr: string): string[] => [...new Set(bindPaths(expr).map((p) => p.split('.')[0]))];

/** Dataset id of a bind path (`rent.rows.0.value` -> `rent`); for a derived call, the first dataset it reads. Dataset ids must not contain dots. */
export const bindDatasetId = (path: string): string => bindDatasetIds(path)[0] ?? '';

const SLICE = /^\d*:\d*$/;
const INDEX = /^\d+$/;

/**
 * Resolves `datasetId.seg.seg...` in the parsed dataset files. A segment is an object key, an array index (`0`) or an
 * array slice (`5:10`, `:5`, `5:`). Pure; the result is JSON data (never mutated here).
 */
export const resolveBind = (path: string, datasets: Readonly<Record<string, unknown>>): EpisodeResolved => {
  return resolveExpr(parseBind(path), path, datasets);
};

const resolveExpr = (e: BindExpr, whole: string, datasets: Readonly<Record<string, unknown>>): EpisodeResolved =>
  e.kind === 'call' ? resolveCall(e.fn, e.args, whole, datasets) : e.kind === 'num' ? {ok: true, value: e.value} : resolvePath(e.path, datasets);

const num = (r: EpisodeResolved, what: string): {ok: true; value: number} | {ok: false; error: string} =>
  !r.ok ? r : typeof r.value === 'number' && Number.isFinite(r.value) ? {ok: true, value: r.value} : {ok: false, error: `${what} is not a finite number`};

const list = (r: EpisodeResolved, what: string): {ok: true; value: number[]} | {ok: false; error: string} => {
  if (!r.ok) return r;
  if (!Array.isArray(r.value)) return {ok: false, error: `${what} is not a list`};
  const out = r.value.map((v) => (typeof v === 'number' ? v : v !== null && typeof v === 'object' ? (v as {value?: unknown}).value : NaN));
  return out.every((v) => typeof v === 'number' && Number.isFinite(v)) ? {ok: true, value: out as number[]} : {ok: false, error: `${what} must be numbers or objects with a numeric "value"`};
};

const ARITY: Record<string, number> = {diff: 3, pct: 3, total: 2, share: 3, rank: 2};

const resolveCall = (fn: string, args: BindExpr[], whole: string, datasets: Readonly<Record<string, unknown>>): EpisodeResolved => {
  if (!(fn in ARITY)) return {ok: false, error: `unknown derived function "${fn}" in "${whole}" (known: ${Object.keys(ARITY).join(', ')})`};
  if (args.length !== ARITY[fn]) return {ok: false, error: `${fn}() takes ${ARITY[fn]} arguments${fn === 'rank' ? '' : ' (the last one is the explicit decimals)'}, got ${args.length} in "${whole}"`};
  const arg = (i: number): EpisodeResolved => resolveExpr(args[i], whole, datasets);
  const nums = (idx: number[]) => idx.map((i) => num(arg(i), `argument ${i + 1} of ${fn}()`));
  const bad = (rs: Array<{ok: boolean; error?: string}>) => rs.find((r) => !r.ok) as {ok: false; error: string} | undefined;
  let v: number | null;
  if (fn === 'total') {
    const l = list(arg(0), `argument 1 of total()`), d = nums([1]);
    const b = bad([l, ...d]); if (b) return b;
    v = total((l as {value: number[]}).value, (d[0] as {value: number}).value);
  } else if (fn === 'rank') {
    const x = nums([0]), l = list(arg(1), 'argument 2 of rank()');
    const b = bad([...x, l]); if (b) return b;
    v = rankOf((x[0] as {value: number}).value, (l as {value: number[]}).value);
  } else {
    const n = nums([0, 1, 2]);
    const b = bad(n); if (b) return b;
    const [a, c, d] = n.map((r) => (r as {value: number}).value);
    v = fn === 'diff' ? difference(a, c, d) : fn === 'pct' ? percentChange(a, c, d) : share(a, c, d);
  }
  return v === null ? {ok: false, error: `${fn}() has no value for "${whole}" (zero base, empty list or value not in the list)`} : {ok: true, value: v};
};


const resolvePath = (path: string, datasets: Readonly<Record<string, unknown>>): EpisodeResolved => {
  const [id, ...segs] = path.split('.');
  if (!id) return {ok: false, error: `bind path "${path}" has no dataset id`};
  if (!Object.prototype.hasOwnProperty.call(datasets, id)) return {ok: false, error: `dataset "${id}" has no loaded data`};
  let cur: unknown = datasets[id];
  let at = id;
  for (const seg of segs) {
    if (Array.isArray(cur) && SLICE.test(seg)) {
      const [a, b] = seg.split(':');
      cur = cur.slice(a === '' ? 0 : Number(a), b === '' ? undefined : Number(b));
    } else if (Array.isArray(cur) && INDEX.test(seg)) {
      if (Number(seg) >= cur.length) return {ok: false, error: `index ${seg} is out of range at "${at}" (length ${cur.length})`};
      cur = cur[Number(seg)];
    } else if (cur !== null && typeof cur === 'object' && !Array.isArray(cur) && Object.prototype.hasOwnProperty.call(cur, seg)) {
      cur = (cur as Record<string, unknown>)[seg];
    } else {
      return {ok: false, error: `"${seg}" not found at "${at}"`};
    }
    at = `${at}.${seg}`;
  }
  return {ok: true, value: cur};
};
