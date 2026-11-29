/** Every kit scene type (parity with `src/kit/scenes/types.ts` is a unit test). */
export const EPISODE_SCENE_TYPES = ['hook', 'stat', 'ranking', 'comparison', 'waterfall', 'longRanking', 'breakdown', 'valueChange', 'versus', 'rankChange', 'stepChart', 'recap', 'method', 'neededVsEarned', 'takeaway', 'endCard', 'chapter', 'disclaimer', 'mapHero', 'choropleth', 'tileGrid', 'stateMap', 'regionHighlight', 'flyToCity', 'chartHeadline', 'device'] as const;

/** Types with a native `source` slot; the source line is attached there. */
export const EPISODE_SOURCE_SLOT_TYPES: readonly string[] = ['method', 'choropleth', 'tileGrid', 'stateMap', 'regionHighlight', 'flyToCity', 'chartHeadline'];

/** Bound fields that must resolve to a finite number. */
export const EPISODE_NUMERIC_FIELDS: readonly string[] = ['value', 'from', 'to', 'startValue', 'end'];
