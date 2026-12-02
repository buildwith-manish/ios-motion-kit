# kit-rank-reveal: progress

Goal: the channel's signature ranked countdown, #10 to #1. Each item has a name, a value and an optional icon or
state/city map. Driven only by JSON, any topic, 16:9 and 9:16. Work is on `main`; the scene stays `ranking` (no parallel
scene) and existing `ranking` data files (`data: TickerStep[]`) must keep rendering as before.

## Polish pass (iOS feel): step 1, reuse audit

Source of every finding below: reading the code and the committed QA/stills of the first build. Nothing is rendered in the sandbox.

### What each item reuses
| Item | Kit piece reused | Tokens |
|---|---|---|
| Accent means only "#1": #1 row ring, #1 hero ring, filled #1 chip | existing `ring()` and chip in `rankRevealScene.tsx` | `colors.accent`, `rgba` |
| Ranks 2 to 10 list circles: neutral glass disc, thin outline, number in primary | list chip div in `rankRevealScene.tsx` (flat disc, no extra backdrop blur per row) | fill `colors.text.primary` at a white level; outline `theme.glass.chip.rimFrom` (the glass rim colour) at `rimWidthPx`; number `text.primary` |
| Rail circles 10 to 1: neutral glass discs, lit current circle may use accent | `CountdownRail.tsx`: new optional prop `variant: 'accent' \| 'glass'`, default `'accent'` (unchanged for `ProductionDemo`); the scene passes `'glass'` | same as above; lit circle `accent` + `onAccent`; connector `text.secondary` / `text.tertiary` |
| Big "#1" in the hero card | hero rank text in the scene | `text.primary` (was accent for ranks 1 to 3) |
| Readable #1 chip number | chip in the scene | `colors.onAccent` (midnight: #04130D on mint) |
| Current item / other rows / dim | `emphasisFloor` from `charts/emphasis.ts`, `RANK_DIM_TO` | current row `text.primary`; other rows `text.secondary`; dim target never below `emphasisFloor(theme, RANK_DIM_TO)` |
| Top 3 by size, weight, brighter glass pill | `RANK_SCALE` (size steps) in the layout, row background | weight `bold` for ranks 1 to 3, `regular` below; row fill `text.primary` at a higher white level for the top 3 |
| State map: current tile large and bright, others very faint, no legend | `TILE_GRID_CELLS` / `tileGridLayout`, existing locator code in `RankShape` | current tile `accent` fill + `onAccent` label (as asked in step 4); other tiles `text.tertiary` at a low alpha |
| Row padding: amount gets the same right padding as the left | `rankRevealLayout.ts` (`rowPad`), `space()` | `spacing[4]` for both sides |
| Camera push vs safe area | `RANK_PUSH_TO`, `safeRect(theme, 'title')` | none |
| Springs | `SPRING`, `iosSpring`, `iosEase`, `emphasize` from `src/kit/motion`, unchanged | none |

Tokens that I checked exist: `accent`, `onAccent`, `text.primary / secondary / tertiary`, `theme.glass[tier].rimFrom / rimMid / rimWidthPx`, `emphasisFloor`, `karaokeInactiveOpacity`. One interpretation to confirm: the theme has no single flat "glass border colour". The glass outline is the gradient rim (`rimFrom`, `rimMid`, `rimWidthPx`), so the neutral circles take their outline colour from `glass.chip.rimFrom`. No hard-coded colour is added.

### Causes found in the code (not yet fixed at this step)
- Chip number 1.4:1: the scene sets `color: onAccent` and then spreads `textStyle(theme, 'number', ...)` after it. `textStyle` always sets `color` (default `text.primary`, white), so the spread overrides `onAccent`. White on mint measured 1.36 and 1.43. `CountdownRail` has the same ordering for its lit circle (default variant left as it is, other templates use it).
- Ranks 2 and 3 at 4.3 and 3.9: rows dim to `RANK_DIM_TO` 0.55 on top of a 0.1 white fill. The floor is a 3:1 floor (`karaokeDim`), but the QA check asks 4.5:1 for text, so 0.55 is too low for the 48 px / 44 px numbers on the list glass.
- Title outside the safe area at about 9 to 11 s in Demo-5 (both shapes): the camera push scales the whole title-safe block (`transform: scale(1 -> 1.025)`) around the hero centre. The title sits on the safe edge, so at full push it moves out by about 2.5 % of its distance from that centre (left 96 to 86 px, as in the QA box). Demo-10 is not flagged only because its sampled times are before #1 lands.

### What limits the vertical layout today
The empty bottom fifth of `Kit-Rank-Demo-10-Vertical` is not slack. The portrait `title` safe area reserves 22 % at the bottom (`SAFE_AREA.portrait.title.bottom = 0.22`, 422 px of 1920) for the Shorts/Reels UI, and `totalH == safeH` (1305.6 px) in the layout today. For ten items the row height is not limited by the 76 or 96 px cap but by the space: `rowFit = (listCap - 2 x listPad - 9 x gap) / 10 = 63.3 px`, with `listCap = mainH - heroMin - gap` and `heroMin = max(430, 0.36 x mainH) = 430`. That is why raising the cap had no effect. With five items the cap does bind (rows at 96 px), and the hero already takes the rest (603 px). So the free height can only be used by going below the title-safe bottom (the Shorts UI zone). I do not plan to do that; see step 5.

## Step 1: audit (first build)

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
