# kit-breakdown: progress

Goal: one data shape that explains where money goes (a total or gross pay, and labelled parts or deductions), with a
`style` field that draws the same JSON as a waterfall, a donut or a stacked bar, ending on "what is left". Used for
"can one paycheck afford rent", tax breakdowns and budgets. Work is on `main`; existing `breakdown` and `waterfall`
data must keep rendering as before.

## Step 1: audit

Both scenes live in `src/kit/scenes/dataStoryTemplates.tsx` and share `StoryFrame` (title block above one glass card).

### `breakdown` (`BreakdownScene` -> `StackedBar`)
Data: `{title, parts: [{id, label, value}], labelMode?: 'percent'|'value', format?, highlight?, choreo?}`.

Does: one glass bar split into parts, grown from the left on one spring; wrapping chip legend with percent (largest
remainder, sums to 100) or value; `highlight` dims the other parts to 45 %; `stackedShares` throws on negative or
non-finite values.

### `waterfall` (`WaterfallScene` -> `StartEndWaterfall`)
Data: `{title, startValue: {id,label,value}, steps: [{id,label,delta}], end?: {id?,label}, format?, highlight?, choreo?}`.

Does: vertical glass bars for start, signed steps and optional end; connectors; number roll over each bar; bars enter one
after another (0.12 s); `highlight` dims the others; `flowLayout` throws on non-finite values.

### Missing

| Item | breakdown | waterfall |
|---|---|---|
| Same data shape as the other | No (`parts[].value`) | No (`startValue` + signed `steps[].delta`) |
| `style` switch (waterfall / donut / stacked) | No | No |
| Donut (`SectorMark` exists, no scene here uses it) | No | No |
| Total or gross pay as a field | No (implied sum) | `startValue` only |
| Remainder computed and shown as the hero number | No | Only as the last bar, and only with `end` |
| Check that deductions do not exceed the total | No | No (the bar goes negative) |
| Validation before rendering, naming the scene and field | No (throws mid-render) | No (throws mid-render) |
| 2 to 8 part limit | No | No |
| Labels cannot overlap | Chips wrap; no height fit | No: about 10 bars at 36 px do not fit a slot, especially at 9:16 (labels break mid-word) |
| 9:16 layout | Same component, narrower | Same component, narrower |
| Staggered segments | No (one spring) | Yes |
| Camera push, idle loop | No | No |
| Dedicated demo | One item in `Kit-DataStory-Demo` | One item in `Kit-DataStory-Demo` |

### Plan
- Additive only. The new shape is a second form of the `breakdown` scene type, recognised by `total` or `gross`.
- Old data without `style` renders through the old components, unchanged. Old data with `style` added is mapped onto the
  new shape (`moneyFromBreakdown`, `moneyFromWaterfall`).
- Chart components get optional props only (per-item progress, colours, a row layout for the waterfall); defaults draw as before.
