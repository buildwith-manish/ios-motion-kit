// Validation of a figure set (a dataset with `rows: [{label?, value, rank?, share?, display?}]`): totals add up, ranks match values,
// one rounding style, as-of date and source present. Pure; every problem names the dataset and the field.
import {decimalsOf, rankOf, roundedShares, share} from './derive';

export interface FigureIssue {dataset: string; field: string; message: string}
/** Fallbacks for `asOf` / `source` (the manifest entry's retrievedDate / sourceName). */
export interface FigureMeta {asOf?: string; source?: string}

const isObj = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const label = (row: Record<string, unknown>, i: number): string => String(row.label ?? row.name ?? row.id ?? i);

/** Style key of a preformatted string: its compact suffix (K/M/B/T or none), decimals and thousands separators. */
export const displayStyle = (s: string): string => {
  const m = /(\d[\d,]*)(?:\.(\d+))?\s*([KMBT])?(?![\w])/.exec(s);
  if (!m) return 'none';
  return `${m[3] ?? 'full'}|${m[2]?.length ?? 0}|${m[1].includes(',') ? 'sep' : 'nosep'}`;
};

/** True when the data looks like a figure set (an array `rows` of objects with a `value`). */
export const isFigureSet = (data: unknown): data is Record<string, unknown> & {rows: Record<string, unknown>[]} =>
  isObj(data) && Array.isArray(data.rows) && data.rows.length > 0 && data.rows.every((r) => isObj(r) && 'value' in r);

export const validateFigureSet = (dataset: string, data: unknown, meta: FigureMeta = {}): FigureIssue[] => {
  if (!isFigureSet(data)) return [];
  const out: FigureIssue[] = [];
  const add = (field: string, message: string) => out.push({dataset, field, message});
  const rows = data.rows;

  const asOf = typeof data.asOf === 'string' ? data.asOf : meta.asOf;
  if (!asOf) add('asOf', 'missing: add "asOf": "YYYY-MM-DD" (or retrievedDate in the manifest)');
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf) || Number.isNaN(new Date(asOf).getTime())) add('asOf', `"${asOf}" is not a valid YYYY-MM-DD date`);
  const source = typeof data.source === 'string' ? data.source : meta.source;
  if (!source || !source.trim()) add('source', 'missing: add "source" (or sourceName in the manifest)');

  const bad = rows.map((r, i) => (isNum(r.value) ? -1 : i)).filter((i) => i >= 0);
  for (const i of bad) add(`rows.${i}.value`, `${label(rows[i], i)}: must be a finite number, got ${JSON.stringify(rows[i].value)}`);
  if (bad.length) return out;
  const values = rows.map((r) => r.value as number);

  const declared = data.decimals;
  if (declared !== undefined && (!Number.isInteger(declared) || (declared as number) < 0 || (declared as number) > 10)) add('decimals', `must be an integer 0..10, got ${JSON.stringify(declared)}`);
  const dec = Number.isInteger(declared) ? (declared as number) : Math.max(...values.map(decimalsOf));
  values.forEach((v, i) => { if (decimalsOf(v) > dec) add(`rows.${i}.value`, `${label(rows[i], i)}: ${v} has ${decimalsOf(v)} decimals but the set rounds to ${dec}${declared === undefined ? ' (inferred)' : ''}`); });

  const shares = rows.map((r) => r.share);
  const sDeclared = data.shareDecimals;
  const sDec = Number.isInteger(sDeclared) ? (sDeclared as number) : Math.max(0, ...shares.filter(isNum).map(decimalsOf));
  shares.forEach((v, i) => { if (isNum(v) && decimalsOf(v) > sDec) add(`rows.${i}.share`, `${label(rows[i], i)}: ${v} has ${decimalsOf(v)} decimals but shares round to ${sDec}`); });

  const sum = values.reduce((a, b) => a + b, 0);
  if (data.total !== undefined) {
    if (!isNum(data.total)) add('total', `must be a finite number, got ${JSON.stringify(data.total)}`);
    else if (Math.abs(sum - data.total) > 0.5 * 10 ** -dec * rows.length + 1e-9) add('total', `${data.total} does not match the sum of rows.value (${Math.round(sum * 1e9) / 1e9}), off by ${Math.round((sum - data.total) * 1e9) / 1e9}`);
  }

  if (shares.every(isNum)) {
    const s = shares as number[];
    const tol = 0.5 * 10 ** -sDec * rows.length + 1e-9;
    if (Math.abs(s.reduce((a, b) => a + b, 0) - 100) > tol) add('rows.share', `shares add up to ${Math.round(s.reduce((a, b) => a + b, 0) * 1e9) / 1e9}, expected 100`);
    const whole = isNum(data.total) ? data.total : sum;
    const best = roundedShares(values, sDec);
    s.forEach((v, i) => {
      const direct = share(values[i], whole, sDec);
      if (direct !== null && v !== direct && !(best && v === best[i])) add(`rows.${i}.share`, `${label(rows[i], i)}: ${v} but ${values[i]} of ${whole} is ${direct}`);
    });
  }

  const ties = data.rankTies === 'dense' || data.rankTies === 'max' ? data.rankTies : 'min';
  rows.forEach((r, i) => {
    if (r.rank === undefined) return;
    const want = rankOf(values[i], values, 'desc', ties);
    if (r.rank !== want) add(`rows.${i}.rank`, `${label(r, i)}: rank ${JSON.stringify(r.rank)} but value ${values[i]} ranks ${want} (${ties} ties, highest first)`);
  });

  const styles = new Map<string, number>();
  rows.forEach((r) => { if (typeof r.display === 'string') styles.set(displayStyle(r.display), (styles.get(displayStyle(r.display)) ?? 0) + 1); });
  if (styles.size > 1) {
    const first = rows.findIndex((r) => typeof r.display === 'string');
    const main = [...styles.entries()].sort((a, b) => b[1] - a[1])[0][0];
    rows.forEach((r, i) => { if (typeof r.display === 'string' && displayStyle(r.display) !== main) add(`rows.${i}.display`, `${label(r, i)}: "${r.display}" mixes rounding styles in one set (most rows use ${main}; first display at row ${first})`); });
  }
  return out;
};
