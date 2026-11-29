import {enterStack} from '../motion';
import {TILE_GRID_CELLS} from './tileGridLayout';

/** Smallest tile label size in px at any canvas (the kit text floor, scripts/kit_layout_lint.config.json minText). */
export const STATE_TILE_MIN_TEXT = 28;

export interface StateCell {id: string; col: number; row: number}

/** The 50 states + DC on the 11 x 8 tile grid, in reading order (row, then column). Extends TILE_GRID_CELLS; no second table. Pure. */
export const stateGridPositions = (): StateCell[] =>
  Object.entries(TILE_GRID_CELLS).map(([id, [col, row]]) => ({id, col, row})).sort((a, b) => a.row - b.row || a.col - b.col);

export const STATE_IDS: readonly string[] = stateGridPositions().map((c) => c.id);

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/**
 * Discrete colour-class index for a value on a sequential `[min, max]` or diverging `[min, mid, max]` domain, matching
 * `makeColorScale`'s classes. Clamps outside the domain; -1 for a missing / non-finite value; an all-equal domain gives the middle class.
 * @example valueColorIndex(15, [0, 10], 5) // 4
 */
export const valueColorIndex = (value: number | null | undefined, domain: readonly number[], steps: number): number => {
  if (!finite(value) || !Number.isInteger(steps) || steps < 1) return -1;
  const diverging = domain.length === 3;
  if (!(diverging || domain.length === 2) || !domain.every(finite)) return -1;
  const frac = (a: number, b: number, v: number) => (b === a ? 0.5 : Math.min(1, Math.max(0, (v - a) / (b - a))));
  const pos = diverging ? (value < domain[1] ? 0.5 * frac(domain[0], domain[1], value) : 0.5 + 0.5 * frac(domain[1], domain[2], value)) : frac(domain[0], domain[1], value);
  return Math.min(steps - 1, Math.floor(pos * steps));
};

export type StateRevealOrder = 'value' | 'rank' | 'grid';

/** Competition ranks, 1 = highest; ties share a rank; missing values are absent. */
export const stateRanks = (data: Readonly<Record<string, number | null | undefined>>): Record<string, number> => {
  const entries = STATE_IDS.filter((id) => finite(data[id])).map((id) => [id, data[id] as number] as const);
  return Object.fromEntries(entries.map(([id, v]) => [id, 1 + entries.filter(([, w]) => w > v).length]));
};

/**
 * Order in which tiles enter. 'value': lowest value first; 'rank': rank 1 (highest) first; 'grid': reading order. Ties break by
 * state id, missing values go last (by id), so the order is deterministic. Always returns all 51 ids. Pure.
 */
export const stateRevealOrder = (data: Readonly<Record<string, number | null | undefined>>, order: StateRevealOrder = 'value'): string[] => {
  if (order === 'grid') return [...STATE_IDS];
  const has = STATE_IDS.filter((id) => finite(data[id]));
  const missing = STATE_IDS.filter((id) => !finite(data[id])).sort();
  const sign = order === 'rank' ? -1 : 1;
  return [...has.sort((a, b) => sign * ((data[a] as number) - (data[b] as number)) || (a < b ? -1 : a > b ? 1 : 0)), ...missing];
};

/** Seconds between consecutive tile starts so all 51 have started `spread` seconds after the first. */
export const stateRevealStagger = (n: number, spread: number): number => (n > 1 ? Math.max(0, spread) / (n - 1) : 0);

/** Tile `index` of `n`: spring progress at `time` seconds (iosSpring via enterStack). Depends on seconds only, never on fps. */
export const stateTileProgress = (time: number, index: number, n: number, o: {start?: number; spread?: number; response?: number} = {}): number =>
  enterStack(n, {start: o.start ?? 0, stagger: stateRevealStagger(n, o.spread ?? 1.4), response: o.response})[index].progress(time);

/** Seconds at which each tile starts, by state id. */
export const stateRevealTimes = (order: readonly string[], o: {start?: number; spread?: number} = {}): Record<string, number> => {
  const gap = stateRevealStagger(order.length, o.spread ?? 1.4);
  return Object.fromEntries(order.map((id, i) => [id, (o.start ?? 0) + i * gap]));
};

export interface TileEmphasis {scale: number; /** 0..1 mix toward the background. */ dim: number; /** 0..1 mix toward the text colour. */ lift: number}

/** Highlight state for one tile at emphasis progress `h` (0..1): highlighted tiles scale and brighten, the others dim. No highlight: neutral. */
export const stateTileEmphasis = (highlight: readonly string[] | undefined, id: string, h: number): TileEmphasis => {
  if (!highlight || highlight.length === 0) return {scale: 1, dim: 0, lift: 0};
  const k = Math.min(1, Math.max(0, h));
  return highlight.includes(id) ? {scale: 1 + 0.14 * k, dim: 0, lift: 0.2 * k} : {scale: 1, dim: 0.6 * k, lift: 0};
};
