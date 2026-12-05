/** Every kit scene type (parity with `src/kit/scenes/types.ts` is a unit test). */
export const EPISODE_SCENE_TYPES = ['hook', 'stat', 'ranking', 'comparison', 'waterfall', 'longRanking', 'breakdown', 'budgetBar', 'valueChange', 'versus', 'rankChange', 'stepChart', 'recap', 'method', 'neededVsEarned', 'takeaway', 'endCard', 'chapter', 'disclaimer', 'mapHero', 'choropleth', 'tileGrid', 'stateMap', 'dotGrid', 'regionHighlight', 'flyToCity', 'chartHeadline', 'device', 'intro'] as const;

/** Types with a native `source` slot; the source line is attached there. */
export const EPISODE_SOURCE_SLOT_TYPES: readonly string[] = ['method', 'choropleth', 'tileGrid', 'stateMap', 'regionHighlight', 'flyToCity', 'chartHeadline'];

/** Bound fields that must resolve to a finite number. */
export const EPISODE_NUMERIC_FIELDS: readonly string[] = ['value', 'from', 'to', 'startValue', 'end', 'impactAt'];

/** Optional scene-relative time props checked against each scene's duration. */
export const EPISODE_SCENE_TIME_FIELDS: Readonly<Record<string, readonly string[]>> = {
  hook: ['impactAt'],
  stat: ['impactAt'],
  valueChange: ['impactAt'],
};

/** Optional numeric scene props with inclusive ranges. Project issues include the file and JSON path. */
export const EPISODE_SCENE_NUMERIC_RANGES: Readonly<Record<string, Readonly<Record<string, {min: number; max: number; unit?: string}>>>> = {
  flyToCity: {
    pitch: {min: 0, max: 60, unit: 'degrees'},
    bearing: {min: -180, max: 180, unit: 'degrees'},
    dimOthers: {min: 0, max: 0.6},
  },
};

/** Boolean settings on scene-owned arrays, keyed by array prop and nested field. */
export const EPISODE_SCENE_ARRAY_BOOLEAN_FIELDS: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>> = {
  flyToCity: {countryPins: ['drop'], pins: ['drop']},
};

/** Device scene objects available to plain `video.project.json` data. */
export const EPISODE_DEVICE_OBJECTS = ['lockScreen', 'walletCard', 'appScreen'] as const;

/** Supported shared-element morph renderings. */
export const EPISODE_MORPH_KINDS = ['rect', 'numberToBar'] as const;

/** Required fields per scene type, besides id/type/duration (parity with `src/kit/scenes/types.ts` is a unit test). */
export const EPISODE_REQUIRED_FIELDS: Readonly<Record<string, readonly string[]>> = {'hook': ['title'], 'stat': ['label', 'value'], 'ranking': ['title'], 'comparison': ['title', 'left', 'right'], 'waterfall': ['title', 'startValue', 'steps'], 'longRanking': ['title', 'rows'], 'breakdown': ['title', 'parts'], 'budgetBar': ['title', 'total', 'segments'], 'valueChange': ['title', 'label', 'from', 'to'], 'versus': ['title', 'a', 'b'], 'rankChange': ['title', 'stages', 'items'], 'stepChart': ['title', 'tiers', 'xMax'], 'recap': ['title', 'rows'], 'method': ['title', 'bullets'], 'neededVsEarned': ['title', 'data'], 'takeaway': ['title'], 'endCard': ['title'], 'chapter': ['chapters', 'current'], 'disclaimer': ['text'], 'mapHero': ['title'], 'choropleth': ['title', 'data'], 'tileGrid': ['title', 'data'], 'stateMap': ['title', 'data'], 'dotGrid': ['title'], 'regionHighlight': ['title', 'regions'], 'flyToCity': ['title', 'city'], 'chartHeadline': ['title', 'chart'], 'device': ['title'], 'intro': []};

/** Fields where a scene needs at least one option rather than every option (the countdown ranking accepts `data` or `items`). */
export const EPISODE_REQUIRED_ONE_OF: Readonly<Record<string, readonly string[]>> = {ranking: ['data', 'items']};
