# kit-rank-reveal: progress

Goal: the channel's signature ranked countdown, #10 to #1. Each item has a name, a value and an optional icon or
state/city map. Driven only by JSON, any topic, 16:9 and 9:16. Work is on `main`; the scene stays `ranking` (no parallel
scene) and existing `ranking` data files (`data: TickerStep[]`) must keep rendering as before.

## Step 1: audit

Read: `src/kit/scenes/README.md`, `types.ts`, `Ranking` (`scenes/templates.tsx`), `LongRankingScene` / `RankChangeScene`
(`scenes/dataStoryTemplates.tsx`), `dataviz/Ticker.tsx` + `flip.ts`, `dataviz/LongRanking.tsx`,
`production/CountdownRail.tsx`. Nothing was rendered; every "Works" below is from reading the code, not from a still.

What exists today:
- `ranking` scene (`RankingSceneData`: `title`, `data: TickerStep[]`, `highlight?`, `choreo?`): title plus one `Ticker`, 72 px rows, max 820 px wide, aligned to the top. Each `TickerStep` is the whole ranked list from second `at`.
- `Ticker`: FLIP re-sorting on springs, rolling values, rank chip, accent chip for `highlight`. Rank shown is the row's current index + 1.
- `longRanking`: 20 to 60 rows in a window of at most 8 (6 landscape) that scrolls to `highlight`. No reveal order.
- `rankChange`: bump chart over `stages`. Not a reveal.
- `CountdownRail`: persistent #N..#1 circles with a connector; `current` lights at `at`; pinned top-right of the title-safe area by default (`corner`). Used by `production/ProductionDemo.tsx`.
- No validation of `ranking` data in `layoutSceneSequence` (only map, chart, valueChange, versus, money are validated).

| Item | State | Notes |
|---|---|---|
| Items revealed one at a time, last place up to #1 | Partly | `Ticker` steps can add a row per step, but the list is in display order and rank = index + 1, so a half-revealed list shows its first item as "1", not "10". There is no `count`, no countdown order and the author writes every step by hand. |
| Large rank number per step | Missing | `Ticker` rank chip is about 0.52 x row height (about 40 px). The rail circle is 64 px max. Nothing shows the current item's rank large. |
| List re-sorts on springs (FLIP) | Works | `tickerStateAt` slides rows to the new slot from wherever they are (no teleport, mid-flight safe), values roll, new rows rise in, leaving rows fade out. |
| Top 3 stronger look (size, glow, accent) | Missing | Only an accent rank chip through `highlight` / `tone`. No size step, glow or accent per rank. |
| #1 hero moment (others dim, value rolls up) | Missing | Chart emphasis exists (`charts/emphasis.ts`, `emphasisFloor` contrast-checked dim floor) and versus has a hero overall card, but `ranking` uses neither. |
| Optional icon or state/city shape per item | Missing | Parts exist: `Icon` / `IconTile`, `MonogramTile` / `StateBadge`, the US tile grid `TILE_GRID_CELLS` (needs no baked data) and `RegionLayer` (needs baked map data). Rankings use none of them. |
| Works with `CountdownRail` without overlapping | Not verified | The rail sits at the top-right corner of the title-safe area, the `ranking` title block at the top-left. No scene reserves room for the rail and no still shows both together. |
| 9:16 for Shorts (current item large, small running list) | Missing | `ranking` only scales the Ticker width. |
| Timing preset so each reveal lands on a beat | Missing | Step times are hand-written seconds. |
| Idle loop with per-element offsets | Missing | Versus and valueChange have `idleShift` (period, phase per element); `ranking` has none. |
| Validation (unique ids, finite values, 3 to 10 items) | Missing | A bad `ranking` fails mid-render (or draws wrong) and names no scene. |
| Demo | Missing | `Kit-Scenes-Demo` has one old-style `ranking` scene; no dedicated demo. |

### Plan
Steps 2 to 6 of the task, all additive and optional. New optional fields on `ranking` (`items`, `count`, ...); when `items`
is absent the scene renders exactly as today. Follows the pattern of `docs/kit-versus-progress.md`: pure module with
validation called from `layoutSceneSequence`, separate scene file, demo plus sample JSON, Actions workflow and report script.

## Built and checked
Checked in the sandbox (no rendering):
- `tsc --noEmit`: clean. It was run twice: the first run found that `RankItem` clashed with the existing chart export from `kit/charts`, so the countdown item type is now `RankCountdownItem` (the JSON shape `{id, name, value, icon?, region?}` is unchanged).
- `vitest run tests/kit/rankReveal.test.ts`: 38 tests pass (validation errors, ranking and `count`, timing on the beat grid, motion as pure functions of time, both demo datasets validate).
- Types and validation (step 2): `items` (3 to 10), `count`, `better`, `format`, `timing`, `rail`; the original `data: TickerStep[]` form still validates and `layoutSceneSequence` accepts it.
- Scene, motion, demo (steps 3 to 5) are in `rankRevealScene.tsx`, `rankRevealLayout.ts`, `rankReveal.ts`, `RankDemo.tsx`, `rankSample.json` (made-up numbers; a 10-item state countdown and a 5-item icon countdown, each landscape and vertical).
- Added for step 6: `scripts/kit_rank_report.mts` and `.github/workflows/kit-rank.yml` (workflow_dispatch: stills mid / #1 landing / settled, settled at 4K, seconds per frame at 1080p and 4K, 1.5 s budget at 1080p, plus the shared QA job).

## Not verified
- Every visual claim: nothing has been rendered yet. The look of the #1 hero, the top-3 styling, the dim, the state shapes, the 9:16 layout and the CountdownRail position are unchecked until a still from Actions has been looked at.
- Seconds per frame at 1080p and 4K, and the 1.5 s budget.
- Contrast on glass and safe areas at 1920x1080 and 1080x1920 (the QA job is part of the same workflow).
- Whether the rail overlaps the title in a rendered frame.
