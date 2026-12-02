/** Pure helpers for the ranked countdown form of the `ranking` scene (#10 to #1): validation and ranking. No time input. */
import {ICON_NAMES} from '../icons/generated';
import {consistentFormat} from '../text/consistentFormat';
import {FORMAT_PRESETS, type FormatPresetName, type FormatSpec} from '../text/format';
import {stateRow} from './regionData';
import type {RankItem, RankingSceneData, SceneDefinition} from './types';

export const MIN_RANK_ITEMS = 3;
export const MAX_RANK_ITEMS = 10;

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const text = (s: unknown): s is string => typeof s === 'string' && s.trim().length > 0;

const bad = (scene: {id?: unknown}, what: string): never => {
  throw new RangeError(`Scene "${String(scene.id)}" (ranking): ${what}`);
};

const badFormat = (f: unknown): boolean =>
  f !== undefined && !((typeof f === 'string' && Object.prototype.hasOwnProperty.call(FORMAT_PRESETS, f)) || (typeof f === 'object' && f !== null && !Array.isArray(f)));

/** True when the scene is the countdown form (has `items`); false for the original Ticker form. */
export const isRankReveal = (s: Pick<RankingSceneData, 'items'>): boolean => s.items !== undefined;

/** Throws a RangeError that names the scene, the item and the field. Called from layoutSceneSequence, so bad data fails before any frame renders. */
export const validateRankReveal = (scene: SceneDefinition): void => {
  if (scene.type !== 'ranking') return;
  const s = scene as RankingSceneData;
  if (s.items === undefined) {
    for (const key of ['count', 'better', 'format', 'rail'] as const) if (s[key] !== undefined) bad(s, `${key} needs items (the countdown form)`);
    return;
  }
  if (!text(s.title)) bad(s, 'title is required');
  const items = s.items;
  if (!Array.isArray(items) || items.length < MIN_RANK_ITEMS || items.length > MAX_RANK_ITEMS) {
    bad(s, `items needs ${MIN_RANK_ITEMS} to ${MAX_RANK_ITEMS} entries (got ${Array.isArray(items) ? items.length : typeof items})`);
  }
  const ids = new Set<string>();
  items.forEach((it: RankItem, i: number) => {
    if (typeof it !== 'object' || it === null) bad(s, `items[${i}] must be an object`);
    if (!text(it.id)) bad(s, `items[${i}].id is required`);
    if (ids.has(it.id)) bad(s, `items[${i}].id "${it.id}" is used twice; item ids must be unique`);
    ids.add(it.id);
    if (!text(it.name)) bad(s, `items[${i}] ("${it.id}").name is required`);
    if (!finite(it.value)) bad(s, `items[${i}] ("${it.id}").value must be a finite number (got ${String(it.value)})`);
    if (it.icon !== undefined && !(ICON_NAMES as readonly string[]).includes(it.icon as string)) bad(s, `items[${i}] ("${it.id}").icon "${String(it.icon)}" is not a kit icon name`);
    if (it.region !== undefined) {
      const r = it.region;
      if (typeof r === 'string') {
        if (!stateRow(r)) bad(s, `items[${i}] ("${it.id}").region "${r}" is not a US state (use a USPS code, FIPS or name), or give {city, state?}`);
      } else if (typeof r === 'object' && r !== null && !Array.isArray(r)) {
        if (!text(r.city)) bad(s, `items[${i}] ("${it.id}").region.city is required`);
        if (r.state !== undefined && !(typeof r.state === 'string' && stateRow(r.state))) bad(s, `items[${i}] ("${it.id}").region.state "${String(r.state)}" is not a US state`);
      } else bad(s, `items[${i}] ("${it.id}").region must be a state string or {city, state?}`);
    }
  });
  if (s.count !== undefined) {
    if (!Number.isInteger(s.count) || s.count < MIN_RANK_ITEMS || s.count > MAX_RANK_ITEMS) bad(s, `count must be a whole number from ${MIN_RANK_ITEMS} to ${MAX_RANK_ITEMS} (got ${String(s.count)})`);
    if (s.count > items.length) bad(s, `count ${s.count} is more than the ${items.length} items given`);
  }
  if (s.better !== undefined && s.better !== 'higher' && s.better !== 'lower') bad(s, `better must be "higher" or "lower" (got ${JSON.stringify(s.better)})`);
  if (s.rail !== undefined && typeof s.rail !== 'boolean') bad(s, 'rail must be true or false');
  if (badFormat(s.format)) bad(s, `format must be a preset name (${Object.keys(FORMAT_PRESETS).join(', ')}) or a format object (got ${JSON.stringify(s.format)})`);
};

export interface RankedItem {
  item: RankItem;
  /** Final rank, 1 = first place. */
  rank: number;
}

export interface RankReveal {
  /** The revealed items in rank order (#1 first). */
  ranked: RankedItem[];
  /** The same items in reveal order: last place first, #1 last. */
  revealOrder: RankedItem[];
  /** One unit and precision shared by every value. */
  spec: FormatPresetName | FormatSpec;
  count: number;
}

/** Ranks by `value` (`better` decides which end is first; ties keep the order given), keeps the top `count`. Call after validation. */
export const resolveRankReveal = (s: Pick<RankingSceneData, 'items' | 'count' | 'better' | 'format'>): RankReveal => {
  const items = s.items ?? [];
  const sign = s.better === 'lower' ? 1 : -1;
  const sorted = items.map((item, i) => ({item, i})).sort((a, b) => sign * (a.item.value - b.item.value) || a.i - b.i);
  const count = s.count ?? items.length;
  const ranked = sorted.slice(0, count).map((x, k) => ({item: x.item, rank: k + 1}));
  return {ranked, revealOrder: [...ranked].reverse(), spec: consistentFormat(ranked.map((r) => r.item.value), s.format ?? 'int'), count};
};

/** Seconds between two reveals in the basic timing; step 4 replaces this with timing presets. */
export const RANK_STEP = 1.8;
/** Seconds the first reveal waits after the scene starts (title and cards enter first). */
export const RANK_LEAD = 1.0;
/** Seconds a value takes to roll up; the #1 value takes RANK_HERO_ROLL_FOR. */
export const RANK_ROLL_FOR = 0.9;
export const RANK_HERO_ROLL_FOR = 1.6;
/** Seconds the finished scene holds after the #1 value has rolled up. */
export const RANK_HOLD = 1.2;

export interface RankTimeline {
  /** Absolute second each item is revealed, in reveal order (last place first, #1 last). */
  reveals: number[];
  /** Second the hero and list cards enter. */
  cards: number;
  /** Second the #1 hero moment begins (the last reveal). */
  hero: number;
  /** Second everything has landed (the #1 value has finished rolling). */
  end: number;
}

export const rankTimeline = (count: number, start = 0): RankTimeline => {
  const reveals = Array.from({length: count}, (_, i) => start + RANK_LEAD + i * RANK_STEP);
  const hero = reveals[count - 1] ?? start + RANK_LEAD;
  return {reveals, cards: start + RANK_LEAD - 0.4, hero, end: hero + 0.15 + RANK_HERO_ROLL_FOR};
};
