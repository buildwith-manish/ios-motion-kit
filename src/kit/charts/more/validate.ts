/** Validators for the extra chart kinds. Messages read `file: path: message`; pure, no theme. */
import {formatNumber} from '../../text/format';
import {histogramBins, isoDayMs, finiteNum} from './moreGeometry';
import {MORE_CHART_KINDS, type MoreChart} from './moreTypes';

/** Ids emphasis steps may point at (see MoreChart). */
export const moreItemIds = (c: MoreChart): string[] => {
  switch (c.kind) {
    case 'lollipop': case 'treemap': return c.data.map((d) => d.label);
    case 'dumbbell': case 'bullet': case 'scatter': return c.items.map((d) => d.label);
    case 'bump': return c.series.map((s) => s.name);
    case 'calendar': return c.days.map((d) => d.date);
    case 'gauge': return [c.label];
    case 'flow': return c.items.map((d) => d.label);
    case 'histogram': return histogramBins(c.values, {bins: c.bins, range: c.range as [number, number] | undefined}).map((b) => `${formatNumber(b.from, c.format ?? 'int')}\u2013${formatNumber(b.to, c.format ?? 'int')}`);
  }
};

export const MAX_MORE_ITEMS = 60;
/** Calendar: days up to one leap year; histogram: raw values. */
export const MAX_CALENDAR_DAYS = 366;
export const MAX_HISTOGRAM_VALUES = 20000;

/** All problems of a chart as `file: path: message` strings (empty = valid). `path` is where the chart lives, e.g. `scenes[2].chart`. */
export const validateMoreChart = (file: string, path: string, c: MoreChart): string[] => {
  const errs: string[] = [];
  const bad = (p: string, m: string): void => { errs.push(`${file}: ${path}${p}: ${m}`); };
  const labels = (p: string, names: readonly string[], what: string): void => {
    const seen = new Set<string>();
    names.forEach((n, i) => {
      if (typeof n !== 'string' || !n.trim()) bad(`${p}[${i}]`, `${what} must not be empty`);
      else if (seen.has(n)) bad(`${p}[${i}]`, `${what} "${n}" is listed twice, so focus could not tell the items apart`);
      seen.add(n);
    });
  };
  const count = (p: string, n: number, max: number = MAX_MORE_ITEMS): boolean => {
    if (n === 0) { bad(p, 'is empty (give at least one item)'); return false; }
    if (n > max) { bad(p, `has ${n} items, the most a chart can show legibly is ${max}`); return false; }
    return true;
  };
  const num = (p: string, v: unknown, o: {nullable?: boolean; min?: number} = {}): void => {
    if (v === null && o.nullable) return;
    if (!finiteNum(v)) bad(p, `must be a finite number${o.nullable ? ' or null' : ''} (got ${JSON.stringify(v)})`);
    else if (o.min !== undefined && v < o.min) bad(p, `must be ${o.min} or more (got ${v})`);
  };
  const kind = (c as {kind?: unknown}).kind;
  switch (c.kind) {
    case 'lollipop':
      if (count('.data', c.data?.length ?? 0)) { labels('.data', c.data.map((d) => d.label), 'label'); c.data.forEach((d, i) => num(`.data[${i}].value`, d.value, {nullable: true})); }
      break;
    case 'dumbbell':
      if (count('.items', c.items?.length ?? 0)) {
        labels('.items', c.items.map((d) => d.label), 'label');
        c.items.forEach((d, i) => { num(`.items[${i}].from`, d.from, {nullable: true}); num(`.items[${i}].to`, d.to, {nullable: true}); if (d.from === null && d.to === null) bad(`.items[${i}]`, 'needs at least one of from / to'); });
      }
      break;
    case 'bump':
      if (!c.x?.length) bad('.x', 'is empty (give the periods)');
      if (count('.series', c.series?.length ?? 0)) {
        labels('.series', c.series.map((s) => s.name), 'name');
        c.series.forEach((s, i) => {
          if (s.values.length !== c.x.length) bad(`.series[${i}].values`, `has ${s.values.length} values for ${c.x.length} periods`);
          s.values.forEach((v, k) => num(`.series[${i}].values[${k}]`, v, {nullable: true}));
        });
      }
      break;
    case 'treemap':
      if (count('.data', c.data?.length ?? 0)) {
        labels('.data', c.data.map((d) => d.label), 'label');
        c.data.forEach((d, i) => num(`.data[${i}].value`, d.value, {min: 0}));
        if (!c.data.some((d) => d.value > 0)) bad('.data', 'needs at least one value above zero');
      }
      break;
    case 'calendar':
      if (count('.days', c.days?.length ?? 0, MAX_CALENDAR_DAYS)) {
        const seen = new Set<string>();
        c.days.forEach((d, i) => {
          if (!Number.isFinite(isoDayMs(d.date))) bad(`.days[${i}].date`, `"${String(d.date)}" is not a real date in YYYY-MM-DD form`);
          else if (seen.has(d.date)) bad(`.days[${i}].date`, `"${d.date}" is listed twice`);
          seen.add(d.date);
          num(`.days[${i}].value`, d.value, {nullable: true});
        });
        if (c.levels !== undefined && (!Number.isInteger(c.levels) || c.levels < 1 || c.levels > 6)) bad('.levels', 'must be a whole number from 1 to 6');
      }
      break;
    case 'gauge': {
      labels('.label', [c.label], 'label');
      num('.value', c.value);
      const lo = c.min ?? 0;
      const hi = c.max ?? 100;
      num('.min', lo); num('.max', hi);
      if (finiteNum(lo) && finiteNum(hi) && hi <= lo) bad('.max', `must be greater than min (min ${lo}, max ${hi})`);
      if (c.target !== undefined) num('.target', c.target);
      if (c.shape !== undefined && !['dial', 'ring', 'half'].includes(c.shape)) bad('.shape', `unknown shape ${JSON.stringify(c.shape)} (valid: dial, ring, half)`);
      break;
    }
    case 'flow':
      if (!c.source?.trim()) bad('.source', 'needs the name of what is being split (for example "Paycheck")');
      if (count('.items', c.items?.length ?? 0)) {
        labels('.items', c.items.map((d) => d.label), 'label');
        c.items.forEach((d, i) => num(`.items[${i}].value`, d.value, {min: 0}));
        if (!c.items.some((d) => d.value > 0)) bad('.items', 'needs at least one value above zero');
      }
      break;
    case 'histogram':
      if (count('.values', c.values?.length ?? 0, MAX_HISTOGRAM_VALUES)) {
        c.values.forEach((v, i) => num(`.values[${i}]`, v, {nullable: true}));
        if (c.bins !== undefined && (!Number.isInteger(c.bins) || c.bins < 1 || c.bins > 40)) bad('.bins', 'must be a whole number from 1 to 40');
        if (c.range !== undefined && !(c.range.length === 2 && finiteNum(c.range[0]) && finiteNum(c.range[1]) && c.range[1] > c.range[0])) bad('.range', 'must be [min, max] with max above min');
        if (!c.values.some(finiteNum)) bad('.values', 'has no numbers to count');
      }
      break;
    case 'bullet':
      if (count('.items', c.items?.length ?? 0)) {
        labels('.items', c.items.map((d) => d.label), 'label');
        c.items.forEach((d, i) => {
          num(`.items[${i}].value`, d.value);
          if (d.target !== undefined) num(`.items[${i}].target`, d.target);
          d.ranges?.forEach((r, k) => num(`.items[${i}].ranges[${k}]`, r));
        });
      }
      break;
    case 'scatter':
      if (count('.items', c.items?.length ?? 0)) {
        labels('.items', c.items.map((d) => d.label), 'label');
        c.items.forEach((d, i) => { num(`.items[${i}].x`, d.x, {nullable: true}); num(`.items[${i}].y`, d.y, {nullable: true}); if (d.size !== undefined) num(`.items[${i}].size`, d.size, {min: 0}); });
        if (!c.items.some((d) => finiteNum(d.x) && finiteNum(d.y))) bad('.items', 'has no point with both x and y');
      }
      break;
    default:
      bad('.kind', `unknown chart kind ${JSON.stringify(kind)} (valid: ${MORE_CHART_KINDS.join(', ')}, bar, line, slope, waterfall, sector)`);
  }
  return errs;
};
