export type EpisodeResolved = {ok: true; value: unknown} | {ok: false; error: string};

/** Dataset id of a bind path (`rent.rows.0.value` -> `rent`). Dataset ids must not contain dots. */
export const bindDatasetId = (path: string): string => path.split('.')[0];

const SLICE = /^\d*:\d*$/;
const INDEX = /^\d+$/;

/**
 * Resolves `datasetId.seg.seg...` in the parsed dataset files. A segment is an object key, an array index (`0`) or an
 * array slice (`5:10`, `:5`, `5:`). Pure; the result is JSON data (never mutated here).
 */
export const resolveBind = (path: string, datasets: Readonly<Record<string, unknown>>): EpisodeResolved => {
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
