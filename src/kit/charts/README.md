# kit/charts

Composable charts: a `<Chart>` frame (thin tabular axes, faint grid, legend) and marks inside it. Everything is a pure function of `frame`; reveals use the kit's iOS springs (`start` in seconds). Data is plain JSON. Labels go through `formatNumber` presets (`yFormat`, `xFormat`). Missing values (`null`) are gaps, never 0.

Series colours, fixed order: accent, positive, warning, negative, primary, secondary (theme tokens; override per series with `tone`). Scales (`linearScale`, `bandScale`, `timeScale`) are small pure helpers, no d3.

Geometry for `<Callout>`: `chartLayout(theme, spec, w, h)` gives `plot`, `point(i, v)`; `seriesPoints(layout, values)` gives px anchors (add the chart's own offset). Sector anchors: `sectorMidpoints`.

```tsx
const x = ['2024-01-01', '2024-07-01', '2025-01-01'];
// Line (multi-series, end labels)
<Chart x={x} xType="time" legend endLabels yFormat="pct" zero={false} frame={f} start={0.5}
  series={[{name: 'Fed', values: [0.053, 0.048, 0.043]}, {name: '10-yr', values: [0.04, null, 0.045]}]}>
  <LineMark endLabels />
</Chart>
// Area (stacked via `stacked` on Chart)
<Chart x={months} stacked series={s} yFormat="usdCompact" frame={f}><AreaMark /></Chart>
// Bar: grouped, `stacked`, or orientation="horizontal"
<Chart x={states} orientation="horizontal" series={s} frame={f}><BarMark radius={10} /></Chart>
// Point / dot plot, Rule (reference line)
<Chart x={states} series={s} frame={f}><RuleMark value={82000} label="Average" showValue /><PointMark /></Chart>
// Stocks-style: gradient+glow area, thin line, scrubber with a pulsing dot and hero value label
<Chart x={prices.map((_, i) => i)} xType="linear" grid={false} series={[{name: 'AAPL', values: prices, tone: 'positive'}]} frame={f}>
  <SparklineMark /><Scrubber at={scrubIndex} tone="positive" />
</Chart>
// Sector (donut) with centre content
<SectorMark data={[{label: 'Housing', value: 1850}, {label: 'Food', value: 620}]} size={520} frame={f} center={<NumberText to={2470} format="usd" frame={f} />} />
// Recipes
<Waterfall items={[{label: 'Revenue', value: 1200}, {label: 'Costs', value: -700}, {label: 'Net', value: 0, total: true}]} yFormat="usdCompact" frame={f} />
<Candlestick candles={[{x: 'W1', open: 10, high: 12, low: 9, close: 11}]} variant="candle" frame={f} />   // or "ohlc"
<SlopeChart leftLabel="2020" rightLabel="2026" format="pct" items={[{name: 'CA', from: 0.1, to: 0.05}]} frame={f} />
<LollipopChart items={[{label: 'WA', value: 99000}]} orientation="horizontal" yFormat="usdCompact" frame={f} />  // stem={false} = dot plot
```

Demo: `Kit-Charts-Demo` (+ `-Vertical`, `-30fps`), sample data is illustrative.

`AreaMark glow` traces a blurred duplicate of the top edge under the outline (theme series colour, contrast-safe opacity); `<SparklineMark>` is a thin-stroke `LineMark` + glowing `AreaMark` for small-multiples / card scenes; `<Scrubber at tone?>` is a playhead inside `<Chart>` — a guide line, a dot with a pulsing halo, and a hero value label sized with `numberSize` (tabular figures). `scrubGeometry(layout, values, at)` is the pure geometry behind it (fractional data index, gaps skipped to the nearest neighbour).

## Emphasis: one claim, pointed at

Give `<Chart emphasis={...}>` (or `SectorMark`, `SlopeChart`, or one mark's own `emphasis` prop) a list of steps. Each step names what to focus; everything else dims, and focus hands from one step to the next on an iOS spring (the same pattern as `regionHighlight`).

```tsx
<Chart x={['Housing', 'Food', 'Care']} series={[{name: 'Spend', values: [1800, 900, 520]}]} yFormat="usd" frame={frame}
  emphasis={{steps: [{at: 2, focus: 'Food'}, {at: 3.6, focus: ['Housing', 'Food']}]}}>
  <BarMark />
  <DirectLabel labels={[{index: 1, at: 2.2}, {index: 0, at: 3.8}]} />
  <CompareMarker from={{index: 1}} to={{index: 0}} at={4} />   {/* "2.0x" */}
</Chart>
```

| Export | What |
| --- | --- |
| `ChartEmphasis {steps, dimTo?, response?}` | `steps[]`: `{at (s), focus, label?, response?}`. `focus` is an item id (category label / name), an index, a series name, `{id, index, series, range: [from, to]}`, or a list of these. `at` is on the same clock as `frame / fps`. |
| `emphasisOpacity(theme, emphasis, time, item)` | 0..1 opacity of one item (pure). 1 before the first step. |
| `emphasisFloor(theme, dimTo)` | Dimmed items never go below `max(dimTo, karaokeInactiveOpacity(theme))`, so they stay readable (default `dimTo` 0.28, so the theme token usually sets the floor). |
| `emphasisDimAt`, `emphasisFocusAt`, `emphasisStepProgress`, `activeStepAt`, `stepTargets` | Timing pieces; the dim is the sum of step progress capped at 1, so it holds through a handoff. |
| `<DirectLabel labels>` | Value or name labels attached to mark points; overlaps are separated with `nudgeRects` and the points are fixed obstacles (`directLabelLayout`). |
| `<CompareMarker from to mode>` | Bracket or arrow between two items: `ratio` ("2.1x") or `diff` ("+$2,300", in the chart format). `compareText`, `bracketGeometry` are the pure parts. |

Series-level marks (a line) have no index, so index and range focus do not dim lines; focus a line by series name. Marks without `emphasis` draw exactly as before.
| `<StartEndWaterfall startValue steps end>` | Glass waterfall with labels >= 36 px and one shared number style; pure layout `flowLayout` (waterfallLayout.ts). |
| `<StackedBar parts labelMode>` | One glass bar split into parts, chip legend; percents sum to 100 (`stackedShares`). |
| `<RankChange items stages>` / `<StepChart tiers xMax>` | Bump chart and tier step chart; pure parts `rankPoints`, `rankLineUpTo`, `stepPath`. |
| `<SegmentBar total segments hero? width>` | One glass bar for a total split into segments; the hero is accent and lands last; `mini` for cards, `magnifier` for a sliver, `heroLine={false}` when a scene shows the figure elsewhere. Mounted as the `budgetBar` scene (`src/kit/scenes/README.md`). Pure parts `segmentBarLayout`, `fittedSegmentBarWidth`, `heroSegmentRect`. |

## Skins (P2)

`skin` changes only how marks are drawn (fill, edge, weight). Geometry, animation and emphasis are identical, and leaving it unset keeps the original look pixel for pixel.

| Skin | Bodies | Lines / areas |
|---|---|---|
| `glass` | translucent tint, hairline edge, top sheen (no blur: real glass only via `<Glass>`) | gradient area |
| `flat` | solid, small radius | uniform light area |
| `outline` | 12 % tint, 2 px edge, hollow dots | line only |
| `gradient` | vertical colour fade | stronger gradient area |
| `minimal` | thin capsule bars and rings | thin line, no area fill |

```tsx
<Chart x={q} series={s} skin="outline" patterns><BarMark /></Chart>
```

JSON (project, scene, or `props`; the project skin applies to every `chartHeadline` scene that has none):

```json
{"skin": "flat", "scenes": [{"id": "rent", "type": "chartHeadline", "duration": 8, "skin": "outline", "props": {"title": "Rent outran pay", "chart": {"kind": "bar", "data": [{"label": "2019", "value": 1200}, {"label": "2024", "value": 1850}]}}}]}
```

Unknown names fail `kit:project-check`: `file: path: unknown skin "neon" (valid: glass, flat, outline, gradient, minimal)`.

Semantic colours and redundant encoding: with a skin, `WaterfallMark` takes gain / loss fills from the style pack (`styleOf(theme).gainFill / lossFill`) and labels carry `▲` / `▼`. `patterns` gives each series a hatch (bars, sectors) or dash (lines, areas) and draws losses hatched, so a greyscale print still separates them. Demo: `Kit-ChartSkins-Demo[-Vertical]` (`src/kit/charts/entry.tsx`) shows line, area, bar, stacked, sector and waterfall in every skin.

## More chart kinds (visual-flex P3)

Ten extra kinds, all plain JSON inside a `chartHeadline` scene (`chart.kind`), so they get the scene's title, emphasis steps, labels, source line, `skin` and validation. Code: `src/kit/charts/more/` (pure geometry `moreGeometry.ts`, validators `validate.ts`, components `MoreCharts.tsx`). Demo: `Kit-ChartMore-Demo[-Vertical]` (`src/kit/scenes/ChartMoreDemo.tsx`, entry `src/kit/charts/moreEntry.tsx`).

| kind | draws | emphasis id | notes |
|---|---|---|---|
| `lollipop` | stem + dot per item (existing `LollipopChart`) | label | `null` value leaves a gap; negatives hang below zero |
| `dumbbell` | from -> to dots per row | label | change written as `▲ +450` / `▼ −60`; dashed line for losses with `patterns` |
| `bump` | rank over time (rank 1 on top, recomputed per period from `values`) | series name | `null` breaks the line; 10+ series shrink the row pitch |
| `treemap` | squarified area = value | label | cells <= 0 are dropped; labels sit on a scrim and are truncated to fit |
| `calendar` | weeks as columns, Monday first | `YYYY-MM-DD` (index ranges follow `days` order) | one hue in `levels` steps (1-6); magnitude only; `null` = empty cell |
| `gauge` | dial / ring / half dial | label | clamps and says `above max` / `below min`; optional `target` tick with `▲`/`▼` gap |
| `flow` | one source split into parts (paycheck) | item label | value and share per part; parts <= 0 dropped |
| `histogram` | equal-width bins of raw `values` | bin label `from–to` in `format` | `bins` or `range`; nulls ignored; edge labels thinned |
| `bullet` | value bar, target tick, range bands | label | negative values hang left of zero; gap to target with arrow and sign |
| `scatter` | named points, size optional | label | labels avoid each other and the dots; beyond `maxLabels` (24) only emphasised points are named |

```json
{"id": "flow", "type": "chartHeadline", "duration": 6, "skin": "flat",
 "title": "Where a $4,200 paycheck goes",
 "chart": {"kind": "flow", "source": "Paycheck", "format": "usd",
   "items": [{"label": "Rent", "value": 1500}, {"label": "Tax", "value": 900}, {"label": "Savings", "value": 700}]},
 "emphasis": {"steps": [{"at": 1.8, "focus": "Savings", "label": "1 in 6 dollars saved"}]}}
```

Rules shared by every kind: `format` is any `formatNumber` preset or spec; labels longer than their slot are cut with one rule (`truncateLabel`: keep n-1 characters, add an ellipsis) after measuring with the theme font; empty data, a single item, nulls and negatives never produce NaN; skins `glass` (default), `flat`, `outline`, `gradient`, `minimal` and `patterns` work on every kind; gain / loss always carry an arrow or sign; colours come from the theme and style pack only. Bad data fails with `Scene "id": chart.items[2].value: must be a finite number ...`; an unknown kind lists the valid kinds.

Used as components: `<DumbbellChart>`, `<BumpChart>`, `<TreemapChart>`, `<CalendarHeatmap>`, `<GaugeChart>`, `<FlowChart>`, `<HistogramChart>`, `<BulletChart>`, `<LabeledScatter>` take `width`, `height`, `frame`, `start`, `emphasis`, `skin`, `patterns`. They draw their own axes and scales (they are not children of `<Chart>`).

## DotGrid

| Export | What |
| --- | --- |
| `<DotGrid>` | Spring-revealed square-cell grid; lit dots use the accent, unlit dots use a neutral tone, and optional hollow/question dots stay unlit. Dots are plain `div`s. |
| `dotGridModel`, `dotGridOrder` | Lit set, ripple/row/seeded ordering, and per-dot reveal times in seconds. Seeded ordering is deterministic. |
| `dotGridLayout` | Centres square cells inside a landscape or portrait box. |
| `dotGridValidationIssues` | Pure field and index validation; used by the scene and `video.project.json` checker. |

`DotGrid` rolls its count with `NumberText` and uses `microEventAt` for per-question pulses. Options and the scene example:
`src/kit/scenes/README.md`, `Kit-StateMap-Demo[-Vertical]`; tests: `tests/kit/dotGrid.test.ts`.
