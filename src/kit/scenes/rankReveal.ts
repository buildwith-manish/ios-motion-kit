/** Pure helpers for the ranked countdown form of the `ranking` scene (#10 to #1): validation and ranking. No time input. */
import {ICON_NAMES} from '../icons/generated';
import {consistentFormat} from '../text/consistentFormat';
import {FORMAT_PRESETS, type FormatPresetName, type FormatSpec} from '../text/format';
import {stateRow} from './regionData';
import {iosEase, SPRING, emphasize, iosSpring} from '../motion';
import {idleShift} from './valueShift';
import {validateRevealStackOptions} from '../reveal/revealStack';
import type {RankCountdownItem, RankTimingPreset, RankTimingSpec, RankingSceneData, SceneDefinition} from './types';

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
    for (const key of ['count', 'better', 'format', 'rail', 'timing'] as const) if (s[key] !== undefined) bad(s, `${key} needs items (the countdown form)`);
    if (s.stack === true) bad(s, 'stack needs items (the countdown form)');
    if (s.stackOptions !== undefined) bad(s, 'stackOptions needs items (the countdown form)');
    return;
  }
  if (!text(s.title)) bad(s, 'title is required');
  const items = s.items;
  if (!Array.isArray(items) || items.length < MIN_RANK_ITEMS || items.length > MAX_RANK_ITEMS) {
    bad(s, `items needs ${MIN_RANK_ITEMS} to ${MAX_RANK_ITEMS} entries (got ${Array.isArray(items) ? items.length : typeof items})`);
  }
  const ids = new Set<string>();
  items.forEach((it: RankCountdownItem, i: number) => {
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
  if (s.stack !== undefined && typeof s.stack !== 'boolean') bad(s, 'stack must be true or false');
  if (s.stackOptions !== undefined && s.stack !== true) bad(s, 'stackOptions needs stack: true');
  if (s.stackOptions !== undefined) validateRevealStackOptions(s.stackOptions, `Scene "${String(s.id)}" stackOptions`);
  validateTiming(s);
  if (badFormat(s.format)) bad(s, `format must be a preset name (${Object.keys(FORMAT_PRESETS).join(', ')}) or a format object (got ${JSON.stringify(s.format)})`);
};

export interface RankedItem {
  item: RankCountdownItem;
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


/** Resolved timing: seconds per beat and beat counts. */
export interface RankTiming {
  beat: number;
  every: number;
  lead: number;
  heroPause: number;
}

export const RANK_TIMING_PRESETS: Readonly<Record<RankTimingPreset, RankTiming>> = {
  steady: {beat: 0.5, every: 3, lead: 2, heroPause: 1},
  quick: {beat: 0.5, every: 2, lead: 2, heroPause: 1},
  dramatic: {beat: 0.5, every: 4, lead: 3, heroPause: 2},
};

/** Seconds a value takes to roll up; the #1 value takes RANK_HERO_ROLL_FOR. */
export const RANK_ROLL_FOR = 0.9;
export const RANK_HERO_ROLL_FOR = 1.6;
/** Seconds after a reveal before its value starts to roll. */
export const RANK_ROLL_DELAY = 0.15;
/** Seconds the finished scene holds after the #1 value has rolled up (enforced). */
export const RANK_HOLD = 1.2;
/** Seconds the cards enter before the first reveal. */
const CARDS_BEFORE_FIRST = 0.4;

const whole = (n: unknown, lo: number, hi: number): boolean => typeof n === 'number' && Number.isInteger(n) && n >= lo && n <= hi;

/** Fills the gaps of a timing spec from the default preset. A preset name gives that preset. */
export const resolveTiming = (t: RankTimingPreset | RankTimingSpec | undefined): RankTiming => {
  if (typeof t === 'string') return RANK_TIMING_PRESETS[t] ?? RANK_TIMING_PRESETS.steady;
  return {...RANK_TIMING_PRESETS.steady, ...(t ?? {})};
};

const validateTiming = (s: RankingSceneData): void => {
  const t = s.timing;
  if (t === undefined) {
    // no timing given: the default preset still has to fit the duration
  } else if (typeof t === 'string') {
    if (!Object.prototype.hasOwnProperty.call(RANK_TIMING_PRESETS, t)) bad(s, `timing "${t}" is not a preset (${Object.keys(RANK_TIMING_PRESETS).join(', ')}); or give {beat, every, lead, heroPause}`);
  } else if (typeof t === 'object' && t !== null && !Array.isArray(t)) {
    if (t.beat !== undefined && !(finite(t.beat) && t.beat >= 0.25 && t.beat <= 2)) bad(s, `timing.beat is seconds per beat, 0.25 to 2 (got ${String(t.beat)})`);
    if (t.every !== undefined && !whole(t.every, 1, 8)) bad(s, `timing.every is a whole number of beats from 1 to 8 (got ${String(t.every)})`);
    if (t.lead !== undefined && !whole(t.lead, 1, 8)) bad(s, `timing.lead is a whole number of beats from 1 to 8 (got ${String(t.lead)})`);
    if (t.heroPause !== undefined && !whole(t.heroPause, 0, 8)) bad(s, `timing.heroPause is a whole number of beats from 0 to 8 (got ${String(t.heroPause)})`);
    const r = resolveTiming(t);
    if (r.lead * r.beat < 0.8 - 1e-9) bad(s, `timing.lead x beat is ${(r.lead * r.beat).toFixed(2)} s; the title and cards need at least 0.8 s before the first reveal`);
  } else bad(s, 'timing must be a preset name or {beat, every, lead, heroPause}');
  if (finite(s.duration) && Array.isArray(s.items) && s.items.length >= MIN_RANK_ITEMS && s.items.length <= MAX_RANK_ITEMS && (s.count === undefined || (Number.isInteger(s.count) && s.count >= MIN_RANK_ITEMS && s.count <= s.items.length))) {
    const needed = rankTimeline(s.count ?? s.items.length, 0, t).end + RANK_HOLD;
    if (s.duration < needed - 1e-9) bad(s, `duration ${s.duration} s is too short for ${s.count ?? s.items.length} reveals at this timing; needs at least ${needed.toFixed(2)} s`);
  }
};

export interface RankTimeline {
  /** Absolute second each item is revealed, in reveal order (last place first, #1 last). Every one is `start` plus a whole number of beats. */
  reveals: number[];
  /** Second the hero and list cards start to enter. */
  cards: number;
  /** Second the #1 hero moment begins (the last reveal). */
  hero: number;
  /** Second everything has landed (the #1 value has finished rolling). */
  end: number;
  beat: number;
}

/** Reveal seconds on the beat grid, counted from the scene start. */
export const rankTimeline = (count: number, start = 0, timing?: RankTimingPreset | RankTimingSpec): RankTimeline => {
  const t = resolveTiming(timing);
  const reveals = Array.from({length: count}, (_, k) => start + (t.lead + k * t.every + (k === count - 1 ? t.heroPause : 0)) * t.beat);
  const hero = reveals[count - 1] ?? start + t.lead * t.beat;
  return {reveals, cards: reveals[0] - CARDS_BEFORE_FIRST, hero, end: hero + RANK_ROLL_DELAY + RANK_HERO_ROLL_FOR, beat: t.beat};
};

/** Seconds the camera push on #1 reaches full size by, as a share of the scene length it has (it ends with the scene). */
export const RANK_PUSH_TO = 1.025;

/** Idle parameters per element: [period seconds, offset seconds]. Every list row gets its own through `rankRowIdle`. */
export const RANK_IDLE = {title: [6.6, 0.5], rank: [5.2, 1.1], shape: [4.4, 1.9], value: [6, 2.6]} as const;
export const rankRowIdle = (rank: number): readonly [number, number] => [3.6 + 0.45 * (rank % 4), 0.3 + 0.8 * rank];

export interface RankMotion {
  title: number;
  heroCard: number;
  listCard: number;
  /** 0..1: the other rows dim as #1 lands. */
  dim: number;
  /** Short landing bump of the #1 hero (0 at rest). */
  pulse: number;
  /** 0..1 spring of the #1 ring. */
  ring: number;
  /** Scale of the whole composition: 1 until #1, then a slow push to RANK_PUSH_TO that finishes with the scene. */
  camera: number;
  /** Idle values in [-1, 1]; `rows[rank - 1]` is the list row of that rank. Each starts only after its part landed. */
  idle: {title: number; rank: number; shape: number; value: number; rows: number[]};
}

const clamp01 = (n: number): number => Math.max(0, Math.min(1, n));

/** Every animated value of the scene frame that does not depend on which item is current, as pure numbers (no CSS). */
export const rankRevealMotion = (time: number, start: number, duration: number, count: number, timing?: RankTimingPreset | RankTimingSpec): RankMotion => {
  const tl = rankTimeline(count, start, timing);
  const spring = (at: number, response: number): number => clamp01(iosSpring(time - at, response));
  const pushFor = Math.max(1, start + duration - tl.hero);
  return {
    title: spring(start + 0.05, SPRING.SMOOTH),
    // Staggered entrances: title, then the hero card, then the list card.
    heroCard: spring(tl.cards, SPRING.GENTLE),
    listCard: spring(tl.cards + 0.12, SPRING.GENTLE),
    dim: spring(tl.hero + 0.15, SPRING.SNAPPY),
    pulse: Math.max(0, emphasize(tl.hero + 0.1).progress(time)),
    ring: spring(tl.hero + 0.1, SPRING.GENTLE),
    camera: 1 + (RANK_PUSH_TO - 1) * iosEase(clamp01((time - tl.hero) / pushFor)),
    idle: {
      title: idleShift(time, start + 0.9, RANK_IDLE.title[0], RANK_IDLE.title[1]),
      rank: idleShift(time, tl.hero + 0.8, RANK_IDLE.rank[0], RANK_IDLE.rank[1]),
      shape: idleShift(time, tl.hero + 0.8, RANK_IDLE.shape[0], RANK_IDLE.shape[1]),
      value: idleShift(time, tl.end, RANK_IDLE.value[0], RANK_IDLE.value[1]),
      // The row of rank r was revealed at reveals[count - r].
      rows: Array.from({length: count}, (_, i) => idleShift(time, (tl.reveals[count - 1 - i] ?? tl.end) + 0.8, rankRowIdle(i + 1)[0], rankRowIdle(i + 1)[1])),
    },
  };
};

/** The per-reveal motion of the hero card for the item revealed at `at`: entrance springs, the roll and the #1 landing bump. */
export interface RankHeroMotion {
  rank: number;
  name: number;
  value: number;
  shape: number;
  pulse: number;
  rollFrom: number;
  rollFor: number;
}

export const rankHeroMotion = (time: number, at: number, top: boolean): RankHeroMotion => {
  const spring = (a: number, response: number): number => clamp01(iosSpring(time - a, response));
  return {
    rank: clamp01(iosSpring(time - at, 0.7, {bounce: 0.15})),
    name: spring(at + 0.1, SPRING.SMOOTH),
    value: spring(at + 0.18, SPRING.SMOOTH),
    shape: spring(at + 0.14, SPRING.SMOOTH),
    pulse: top ? Math.max(0, emphasize(at + 0.1).progress(time)) : 0,
    rollFrom: at + RANK_ROLL_DELAY,
    rollFor: top ? RANK_HERO_ROLL_FOR : RANK_ROLL_FOR,
  };
};

