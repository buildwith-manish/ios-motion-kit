# kit/scenes

JSON-driven scene templates and a timeline renderer for short explainers. Every scene uses absolute seconds and a
passed frame; transitions overlap adjacent scenes and the total duration is computed from scene durations minus those
overlaps.

```tsx
const scenes = [
  {id: 'hook', type: 'hook', duration: 5, title: 'A clear question', transition: {kind: 'push', duration: 0.5}},
  {id: 'result', type: 'stat', duration: 6, label: 'Monthly total', value: 3250, prefix: '$'},
  {id: 'close', type: 'endCard', duration: 4, title: 'Make the next decision with confidence.'},
] satisfies SceneDefinition[];

const duration = sceneSequenceDuration(scenes); // seconds
<SceneSequence frame={frame} theme={theme} scenes={scenes} atmosphere="deep-ocean" finish="light" />;
```

`SceneDefinition` is plain JSON: `hook`, `stat`, `ranking`, `comparison`, `neededVsEarned`, `takeaway`, `endCard`, `device`,
`mapHero`, or `dotGrid`. Ranking step times are relative to that scene's start. Each scene can override the default transition and
atmosphere; use `transition: false` or `atmosphere: false` to disable either. `fitSceneTitle` provides conservative
title sizing within the theme's safe area.

`stat` and the countdown form of `ranking` also accept `stack: true` (default off) plus optional `stackOptions`
(`maxVisibleDepth`, `orientation`, `variation`, and spring responses). This uses `kit/reveal`'s `RevealStack` and
`RankCard`; the existing ranking hero/list form and `rail: true` `CountdownRail` remain unchanged. The stat form
stacks `from` behind `value` when `from` is present. Details: `src/kit/reveal/README.md`.

`hook`, `stat` and `valueChange` also accept optional `impactAt` seconds from scene start. It is off by default and
disabled when the resolved motion tier is `calm`; `impactCue(at)` provides an optional peak-aligned `impact-soft` sound.

`layoutSceneSequence`, `sceneSequenceDuration`, and `sceneSequenceFrames` are pure timeline helpers. Adjacent
transitions may not overlap inside a scene; invalid durations, ids, or transition settings throw a `RangeError`.
`SceneSequence` composes the kit's `TransitionScene`, optional `Atmosphere`, and optional `Finish`.

The six-scene, 30-second example is registered as `Kit-Scenes-Demo`; `src/kit/scenes/entry.tsx` is a standalone
Remotion entry point.

## Map scenes, data only

`choropleth`, `regionHighlight`, `tileGrid` and `flyToCity` are plain scene objects too (US only). Region keys may be FIPS,
USPS codes or names (DC included); `null` marks a missing value and draws hatched. Bad ids, empty data and too-short
scenes throw before any frame renders. Choropleth, regionHighlight and flyToCity need the baked map data
(`npm run kit:fetch-data`); `tileGrid` needs none. Full example: `src/kit/scenes/mapScenesDemoData.ts`
(`Kit-MapScenes-Demo`, `Kit-MapScenes-Demo-Vertical`).

`stateMap` is the topic-agnostic heat-map scene (needs no baked data): `{type: 'stateMap', title, data, scale?, domain?, format?, legendTitle?, source?, highlight?: ['TX'], highlightAt?, values?, reveal?: {start, spread, order: 'value'|'rank'|'grid'}, choreo?}`. Values, labels, units and formats are all scene data. Glass tiles (code >= 28 px, 11 columns fit at 1080 wide), tiles enter in value / rank order on an iOS spring, `highlight` scales and brightens while the rest dim; `choreo` (default off) staggers heading, legend and source. Elements carry `data-kit-role` (hero grid, secondary heading, rail legend, footer source). Demo: `Kit-StateMap-Demo`, `Kit-StateMap-Demo-Vertical` (1080x1920).

```ts
const scenes = [
  {id: 'map', type: 'choropleth', duration: 8, title: 'Median rent', data: {CA: 1900, TX: 1300, WV: 850, DC: null}, format: 'usd', source: 'Sample data'},
  {id: 'tiles', type: 'tileGrid', duration: 7, title: 'Every state', data: {CA: 1900, TX: 1300, WV: 850}, format: 'usd'},
  {id: 'pick', type: 'regionHighlight', duration: 9, title: 'Three places', format: 'usd',
   regions: [{id: 'CA', label: 'California', value: 1900, at: 0.8, hold: 2.2}, {id: 'TX', value: 1300, at: 3.2}]},
  {id: 'fly', type: 'flyToCity', duration: 12.5, title: 'New York', city: 'new-york',
   countryPins: [{lat: 41.88, lng: -87.63, label: 'Chicago'}], arc: {from: {lat: 41.88, lng: -87.63}, to: {lat: 40.71, lng: -74.0}},
   callouts: [{lat: 40.7549, lng: -73.984, title: 'Midtown', value: 4300, prefix: '$'}]},
] satisfies SceneDefinition[];
```

`regionsFromRows(rows, {...})` / `regionsFromCsv(text, {...})` turn rows with a state name, USPS code or FIPS into `data`.
Timings (`reveal`, `at`, `hold`) are seconds from the scene start.

`flyToCity` also accepts optional `pitch` (0..60 degrees), `bearing` (-180..180 degrees), and `dimOthers` (0..0.6).
Pitch and bearing follow each flight leg on a spring through the existing `Tilt3D` mechanism. `dimOthers` holds a
theme-colored opacity layer over the base map during the lead-in, then releases it on a spring; the highlighted outline
and pins stay clear. Pin entries accept `drop: true` for a spring that lands at the time assigned by the scene and grows
a ground shadow; on `<MapPin>`, `at` is the landing time when `drop` is set. These options default off and the existing
`MapPin` motion remains when `drop` is omitted. The updated example
is in `Kit-MapScenes-Demo[-Vertical]`; validation issues include the project file and prop path, for example
`video.project.json: scenes[0].props.pitch: pitch must be between 0 and 60 degrees`.

## `dotGrid`: a spring-revealed count

`dotGrid` draws a square-cell grid (10 by 10 by default; at most 900 dots) and rolls the count from zero to the number of lit dots.
Indices are row-major. `litIndices` selects the lit set directly; otherwise `lit` lights the first N dots. The reveal
order is `ripple` (default, distance from `origin`, ties by index), `rows`, or a deterministic `seeded` shuffle
(`seed` defaults to 1). `hollow` draws an outline and `questionIndices` adds a pulsing question mark; both must refer to
unlit dots and may overlap. `label` defaults to `of <total>` and `format` defaults to `int`.

```ts
{id: 'progress', type: 'dotGrid', duration: 6, title: 'Progress across the grid',
 rows: 10, cols: 10, lit: 64, reveal: 'ripple', hollow: [70, 80], questionIndices: [75, 85],
 label: 'of 100', format: 'int'}
```

Lit-dot starts use a 0.02-second stagger capped so the final start is within the 1.6-second reveal window. The layout
fits square cells inside the title-safe area in landscape and portrait. Each dot is a plain `div`; no per-dot glass or
backdrop filter. The existing `Kit-StateMap-Demo` and `Kit-StateMap-Demo-Vertical` show the scene.

## `chartHeadline`: a chart that makes one claim

```ts
{id: 'rent', type: 'chartHeadline', duration: 8, title: 'Housing costs twice as much as food', subtitle: 'Monthly spending',
 chart: {kind: 'bar', format: 'usd', data: [{label: 'Housing', value: 1800}, {label: 'Food', value: 900}]},
 emphasis: {steps: [{at: 2, focus: 'Food', label: 'Food: the baseline'}, {at: 3.6, focus: ['Housing', 'Food']}]},
 labels: [{item: 'Food', at: 2.2}], compare: [{from: 'Food', to: 'Housing', mode: 'ratio', at: 4}],
 sourceIds: ['spending'], manifest}   // or source: 'Source: ...'
```

`chart.kind` is `bar`, `line`, `slope`, `waterfall` or `sector`; focus, labels and markers use the item ids (bar/sector `label`, slope `name`, waterfall `label`, line x value or series name). All times are seconds from the scene start; `reveal.start` (default 0.6) is when the chart begins. `labels` and `compare` work on bar and line charts. The title is the claim and is required; it shrinks to fit 2 lines (landscape) or 4 (portrait) inside the title-safe area. Validation runs in `layoutSceneSequence` with errors that name the scene and list the known ids. Demo: `Kit-ChartHeadline-Demo` (and `-Vertical`): a bar with a 2x marker, then a slope chart that hands focus city by city.

## Data-story scenes
Topic-agnostic: every label, value, unit and format comes from the scene data. Demo: `Kit-DataStory-Demo[-Vertical]` (`DataStoryDemo.tsx`).

| type | data | notes |
|---|---|---|
| `longRanking` | `rows [{id,label,value}]` (20-60, in rank order), `highlight?`, `format?` | scrolls to the highlight; 8 rows max (6 landscape) |
| `breakdown` | `parts [{id,label,value}]`, `labelMode? percent|value`, `highlight?` | stacked bar + chip legend |
| `valueChange` | `label`, `from`, `to`, `format?`, `deltaMode?`, `invert?`, `impactAt?`, and the optional `place`, `reason`, `subtitle`, `pin`, `worth`, `adjustments` (below) | one rolling hero number, delta chip, pulse on landing |
| `budgetBar` | `total`, `segments [{id,label,value:number\|'remainder',tone?}]` (2-8), `hero?`, `format?`, `minSliverPx?`, `minSliverFraction?`, `magnifier?`, `totalLabel?`, `choreo?` | one bar with a hero segment, a big rolling hero figure and an optional caption (below) |
| `versus` | `a`/`b` `{label,value?,lines?,flag?,pin?}`, `better?`, `winsBy?`, `tieText?`, and optional `rows` (3-8, below) | one metric: winner ringed, verdict pill; with `rows`: a comparison table with a winner per row and an overall result |
| `rankChange` | `stages`, `items [{id,label,ranks}]`, `highlight?` | bump chart |
| `stepChart` | `tiers [{from,value}]`, `xMax`, `xFormat?`, `format?` | tiered / threshold values |
| `recap` | `rows` (rank order), `top?`, `startRank?`, `format?` | top-N glass list for endings (8 portrait, 6 landscape) |
| `method` | `title`, `bullets`, `source?`, `asOf?` | methodology / source card |
| `waterfall` | `startValue`, `steps [{id,label,delta}]`, `end?`, `format?`, `highlight?`, `choreo?` | gains positive, drops negative, end bar accent |

### `valueChange`: what an amount is worth after adjusting
All new fields are optional; a data file without them renders exactly as before.

```json
{"id": "city", "type": "valueChange", "duration": 7, "cameraMove": "slowPush",
 "title": "What $50K is worth after adjusting", "label": "Yearly value", "from": 50000, "to": 43800, "format": "usdCompact",
 "place": "Riverton", "reason": "After rent, income tax and commuting",
 "worth": "That is {delta} less buying power than the headline salary.",
 "adjustments": [{"label": "Rent", "amount": -3400}, {"label": "Income tax", "amount": -2100}, {"label": "Commuting", "amount": -700}]}
```

| field | meaning |
|---|---|
| `place`, `reason` | subtitle "reason · place" under the title; `place` also gives a pin chip (`pin: false` hides it) |
| `subtitle` | replaces the built subtitle |
| `worth` | framing line under the chip; `{from}`, `{to}`, `{delta}` become formatted numbers (`{delta}` has no sign) |
| `adjustments` | 1-3 `{label, amount}` rows, signed in the units of `from` / `to` (negative = loss, coloured by the theme; `invert` flips). They need not add up to `to - from` |

Gains and losses take the theme's positive / negative colours; `invert: true` (lower is better) flips them. Bad data (`NaN`, missing
numbers, 0 or 4+ adjustments, blank text, a duration too short for the parts) throws a `RangeError` naming the scene and the field from
`layoutSceneSequence`, before any frame renders. Motion on scenes that use the new fields: title block, pin, label and number spring in one
after another (`choreo` defaults to on), the number rolls (the hero moment), the chip, worth line and rows follow on springs, then a light idle
loop moves each element on its own period and phase. Add `cameraMove: "slowPush"` for the slow camera push (existing scene option).
Demo: `Kit-ValueShift-Demo`, `Kit-ValueShift-Demo-Vertical` (`ValueShiftDemo.tsx`, data `valueShiftSample.json`, made-up numbers). Pure helpers: `valueShift.ts`.

### `versus` with rows: city vs city, state vs state
Two entities, 3 to 8 rows, a winner per row and an overall result, all from the JSON. `rows` is optional: a `versus` without it is the
single-metric scene (`a.value` against `b.value`) and renders exactly as before. With `rows`, `a` and `b` carry the names, and `a.value` / `b.value` are ignored.

```json
{"id": "cities", "type": "versus", "duration": 9, "title": "Northvale vs Eastport: who keeps more?",
 "a": {"label": "Northvale", "flag": "NVL", "pin": "Northvale, Ohio"}, "b": {"label": "Eastport", "flag": "EPT", "pin": "Eastport, Maine"},
 "better": "higher", "format": "usd",
 "rows": [
   {"id": "pay", "label": "Take-home pay a month", "a": 5120, "b": 4780},
   {"id": "rent", "label": "Rent, 1 bedroom", "a": 1480, "b": 1890, "better": "lower"},
   {"id": "tax", "label": "Local tax rate", "a": 0.062, "b": 0.051, "better": "lower", "format": "pct"}]}
```

| field | meaning |
|---|---|
| `rows[] {id, label, a, b, better?, format?}` | 3 to 8 rows, unique ids, finite numbers. `better` (`higher` / `lower`) and `format` default to the scene's, then `higher` / `int`. Equal numbers tie: neither side is emphasised |
| `a`/`b` `flag`, `pin` | optional per side: `flag` is a 1 to 3 character code drawn as a trademark-free tile (`MonogramTile`), `pin` a place name on a map-pin chip |
| `overall` | `rows` (default): rows won ("Northvale wins 2 of 3 rows"). `total`: compares the sums; every row must share one format and one direction |
| `overallText`, `tieText` | `overallText` placeholders `{winner}` `{wins}` `{rows}` `{margin}`; `tieText` replaces the line when the sides are level |

Per row, the winner's number is bold on an accent chip and the loser's dims (never below the theme's contrast-checked dim floor). Rows are not reordered.
Bad data (a count outside 3 to 8, `NaN`, duplicate ids, `total` over mixed formats, a duration too short) throws a `RangeError` naming the scene, row and field
from `layoutSceneSequence`, before any frame renders. Fitting is pure (`versusRowsLayout` in `versus.ts`): every size comes from the font width tables, type stays
at 28 px or more (36 px or more for short labels), a label that is still too long is cut with an ellipsis, and the whole scene fits the title-safe area at 16:9 and 9:16.
Motion: title, side headers and rows spring in one after another, each row's numbers roll and its winner is decided, then the overall card lands as the hero
moment with a short pulse and rings the winning side. The composition drifts slowly (at most 3 px and 1 %), and every element idles on its own period and phase.
Minimum duration is computed (`versusTimeline`), about 4.3 s for 3 rows and 5.8 s for 8. Demo: `Kit-Versus-Demo`, `Kit-Versus-Demo-Vertical` (`VersusDemo.tsx`,
data `versusSample.json`: a 3-row scene and an 8-row scene, made-up numbers). Pure helpers: `versus.ts`.

### `budgetBar`: a total split into segments, one of them the hero

A section title, one big hero figure (the hero segment's true value, rolling), the `SegmentBar` full width and an optional
caption. `breakdown` keeps its two data forms; `budgetBar` is its own type because the hero, the minimum sliver and the
possible negative remainder change the scene, not just the data.

```json
{"id": "budget", "type": "budgetBar", "duration": 7, "title": "Where the monthly budget goes",
 "total": 4000, "totalLabel": "Monthly budget", "format": "usd", "hero": "left", "magnifier": true,
 "segments": [
   {"id": "home", "label": "Housing", "value": 1500},
   {"id": "food", "label": "Food", "value": 800},
   {"id": "left", "label": "Left", "value": "remainder"}
 ]}
```

| field | meaning |
|---|---|
| `total` | the whole budget, a finite number above 0 |
| `segments` | 2 to 8 `{id, label, value}`; one may use `"value": "remainder"` (total minus the others, can be negative), `tone` overrides the colour |
| `hero` | id of the hero segment (accent, the big number, the morph target). Default: the segment using `"remainder"` |
| `minSliverPx`, `minSliverFraction` | minimum hero width so a tiny remainder stays visible. Default `minSliverFraction: 0.04` **when there is a hero** (the `SegmentBar` component default stays off); set either to opt out (`0`) |
| `magnifier` | callout pointing at a hero that needed the minimum sliver (only drawn when it did) |
| `totalLabel` | caption line under the bar |

The hero figure stays the *true* value even when the minimum sliver made the segment wider than its share; a negative
remainder shows a minus, a down arrow and "N% over". Motion: title, hero card, rolling figure and bar enter on iOS
springs (`choreo` spreads them out; without it they overlap tightly), the hero segment lands last with the shared hero
spring, then the caption. Theme tokens only; layout is inside the title-safe area at 16:9 and 9:16.

Bad data (`NaN`, 0 or negative total, fewer than 2 or more than 8 segments, duplicate ids, a part sum above the total
without a remainder, a non-hero negative value, a remainder without a hero for `magnifier`, a duration too short) throws
a `RangeError` naming the scene and the field from `layoutSceneSequence`, before any frame renders. Pure helpers:
`budgetBar.ts` (`budgetBarSpec`, `budgetBarTimeline`, `budgetBarLayout`, `budgetBarHeroRect`, `validateBudgetBar`).
Demo: `Kit-Budget-Demo`, `Kit-Budget-Demo-Vertical` (`BudgetDemo.tsx`, data `budgetSample.json`: a normal remainder, a
tiny one and a negative one, made-up numbers); the same three scenes also run in `Kit-Scenes-Demo`.

**Morph target.** `budgetBarHeroRect(theme, scene)` returns the hero segment's rect in canvas px (the scene's real bar
width, height and origin), so a shared-element morph can land exactly on the hero segment:

```ts
// Two adjacent scenes link when their morph ids match (the same pattern as Kit-Morph-Demo).
const theme = createTheme({canvas: CANVAS.landscape30});
const budget: BudgetBarSceneData = {id: 'budget', type: 'budgetBar', duration: 7, title: 'Where it goes', total: 4000,
  segments: [{id: 'rent', label: 'Housing', value: 1500}, {id: 'left', label: 'Left', value: 'remainder'}]};
const card: Rect = {x: 720, y: 380, width: 480, height: 260, radius: 48};
const heroRect: Rect = budgetBarHeroRect(theme, budget) ?? card;
const scenes: SceneDefinition[] = [
  {id: 'before', type: 'hook', duration: 4, title: 'What is left',
   morph: {id: 'left', fromRect: card, toRect: card}},
  {...budget, transition: {kind: 'blurDissolve', duration: 0.8},
   morph: {id: 'left', fromRect: card, toRect: heroRect}},
];
<SceneSequence frame={frame} theme={theme} scenes={scenes} morphs={(id) => (id === 'left' ? <LeftCard /> : null)} />;
```

The rect is the same one the template draws (`budgetBarLayout` feeds both), so it never drifts from the bar.
Scene morphs accept `kind?: 'rect' | 'numberToBar'`; the default is `rect` and keeps the existing shared-element
rendering. With `kind: 'numberToBar'` on the matching scene pair, the number fades and scales down while its box and
theme-colored fill travel to the bar segment. The final box is exactly the target rect. See `src/kit/morph/README.md`
for the component and pure helper APIs; `Kit-Morph-Demo` includes the opt-in example.

## Motion options on any scene (visual-flex P5)

`transition` (a transition name, an options object, or `false`), `cameraMove` (`slowPush | parallaxDrift | rackFocus`, JSON `camera`) and `motionTier` (`normal | calm`) work on every scene type.
Names are validated by `kit:project-check`. Details and the calm-tier rules: `src/kit/transitions/README.md`, `src/kit/camera/README.md`.

### chartHeadline: more chart kinds
`chart.kind` also accepts `lollipop`, `dumbbell`, `bump`, `treemap`, `calendar`, `gauge`, `flow`, `histogram`, `bullet` and `scatter` (details, JSON example and emphasis ids in `src/kit/charts/README.md`, section "More chart kinds"). Demo: `Kit-ChartMore-Demo[-Vertical]`.

## Plate and object (opt-in)
Any scene accepts `plate: "housing"` (topic plate behind the content) and `object: "house"` (cutout in front of the plate column; not on `device` scenes, whose `object` is lockScreen / walletCard), or option objects; see `src/kit/photos/README.md`. With either set, the plate column takes the left third (top third in portrait) and the template is laid out in the other two thirds. Default off. `SceneSequence photos="placeholder"` draws synthetic images (CI demos).

### `intro` scene

`{"type": "intro", "duration": 2.4, "props": {"variant": "bars", "hitAt": 1.05}}` renders `IntroSting` as a scene (`introTemplate.tsx`). The `channelPack` is read from the project (`video.project.json` -> `channelPack`; the compiler copies it into the scene). `variant`: tile (default), bars, wordmark; `duration` 1.2-3.0 s; `hitAt` in seconds, positive and before the end. `kit:project-check` lists the valid variants for an unknown one. See `src/kit/intro/README.md`.
