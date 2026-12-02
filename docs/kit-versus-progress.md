# kit-versus: progress

Goal: turn the existing `versus` scene into the channel's core "A vs B over several rows" format (city vs city, state vs
state): two entities, 3 to 8 rows, a per-row winner, a final overall line. Driven only by JSON, in 16:9 and 9:16.
Work is on `main`; the scene stays `versus` (no parallel scene) and single-metric data files must keep rendering as before.

## Step 1: audit of `versus` (`VersusScene`, `src/kit/scenes/dataStoryTemplates.tsx`)

Props today (`VersusSceneData`, `src/kit/scenes/types.ts`): `title`, `a` / `b` = `{label, value, lines?}`, `better?`
(`higher` | `lower`), `format?`, `winsBy?`, `tieText?`, `choreo?`, plus the shared scene options (`cameraMove`,
`motionTier`, `plate`, `object`, `layout`, `transition`, `atmosphere`).

**Does it support multiple rows? No.** It compares exactly one number per side. There is no list of rows, no per-row
winner and no overall tally; `lines` is free text under the number, not data.

| Item | State | Notes |
|---|---|---|
| One metric, two sides, number roll | Works | `NumberText` roll on both cards (0.9 s from 0.7 s). |
| Winner logic, higher or lower is better | Works | `resolveVerdict` (`dataviz/verdict.ts`): winner, margin, tie within 1e-9, throws on non-finite. |
| Winner emphasis, loser dims | Works | Winner card gets an accent ring, loser fades to 65 % opacity after the roll (`handoff`). Single metric only. |
| Verdict pill ("A wins by X") | Works | Pill with `winsBy` / `tieText`; one margin only. |
| Shared number format | Works | `consistentFormat` over both values and the margin. |
| Entrance choreography | Partly | `choreo` (default off) staggers title and two cards; nothing inside a card enters on its own. |
| Portrait and landscape | Partly | Row (landscape) or column (portrait) of two cards; fine for one number, no fitting for more content. |
| Names, flags, map pins per side | Partly | Only `label` and free `lines`. No badge / pin, no per-side identity beyond text. |
| Rows (`rows[]`, id, label, a, b) | Missing | |
| Per-row `better`, per-row `format` | Missing | Only one scene-level `better` and `format`. |
| Per-row winner, loser dims | Missing | |
| Overall result ("A wins 5 of 7 rows", or a total) | Missing | |
| Validation (finite numbers, row count) | Partly | `resolveVerdict` throws a bare `RangeError` at render time. Nothing runs in `layoutSceneSequence`, so bad data fails mid-render and the error names no scene. |
| Row stagger on springs, idle loop, camera drift | Missing | `cameraMove` exists on every scene but is not set by default. |
| Text fitting for 3 to 8 rows | Missing | Fixed 80 px number, fixed 36 px lines; would overflow. |
| Episode JSON (`kit:project-check`) | Partly | `versus` requires `title`, `a`, `b` (`EPISODE_REQUIRED_FIELDS`). A rows-only data file needs `a` and `b` for the names, which is the plan, so this still holds. |
| Demo | Partly | One single-metric item in `Kit-DataStory-Demo`; no dedicated demo. |

### Plan
Steps 2 to 6 of the task, all additive and optional: `rows[]` is a new optional field, `a` / `b` keep their shape (their
`value` becomes optional only when `rows` is present, and then `a` / `b` carry the names, flag and pin), so existing data
files keep working. Follows the pattern of `docs/kit-value-shift-progress.md` (validation in a pure module called from
`layoutSceneSequence`, demo + sample JSON, Actions workflow and report script).

## Steps 2 to 5 (what was built)
- **Types and validation** (`types.ts`, `versus.ts`): `rows[] {id, label, a, b, better?, format?}`, `a`/`b` get optional `flag` and `pin`, scene gets `overall` (`rows` | `total`) and `overallText`. `validateVersus` runs from `layoutSceneSequence` and throws a `RangeError` naming scene, row and field (count outside 3 to 8, non-finite numbers, duplicate ids, bad direction or format, `total` over mixed formats, duration too short). Single-metric data files are unchanged.
- **Scene** (`versusRows.tsx`, delegated from `VersusScene` when `rows` is present): per-row winner (bold number on an accent chip; loser dims to the theme's contrast-checked floor), overall card, `versusRowsLayout` (pure, from the font width tables) fits 3 to 8 rows at 16:9 and 9:16.
- **Motion** (`versusMotion`, pure): title, sides and rows spring in one after another, numbers roll, each winner is decided, the overall card lands as the hero moment with a pulse and a ring on the winning side, slow drift (3 px, 1 %), idle loop with a period and phase per element.
- **Demo** (`VersusDemo.tsx`, `versusSample.json`): `Kit-Versus-Demo`, `Kit-Versus-Demo-Vertical`, each a 3-row scene then an 8-row scene (made-up numbers, fictional cities). Registered in `SceneDemo.tsx` (import plus one element line).

## Built and checked
- Steps 1 to 6 are on `main`, one commit per step, prefix `kit-versus:`. `typecheck`, `kit-main-ci` and `kit-pr` passed on the step 6 push.
- Workflow `kit-versus` (manual) ran on Actions (run 46827655867). All 16 stills rendered (3-row and 8-row scenes, landscape and vertical, frames enter / rows / result / done).
- Seconds per frame (software GL, 2 workers, 90-frame clip incl. encode), budget 1.5 s at 1080p:

| size | 3 rows | 8 rows |
|---|---|---|
| 1920x1080 | 0.30 | 0.31 |
| 3840x2160 (`--scale=2`) | 1.29 | 1.51 |
| 1080x1920 | 0.25 | 0.29 |
| 2160x3840 | 1.13 | 1.32 |

  1080p is well inside the budget. 4K is report-only, as specified.
- The reusable `qa` job (contrast, safe area, layout, `layout_fail: false`) finished green.
- The first run failed only in the preview-copy step (`convert` is not on the runner), so no JPGs were committed. Fixed by using ffmpeg (commit "step 6 fix previews step").

## Not verified
- **Nobody has looked at a rendered still.** The stills exist only in the run's artifact (`kit-versus`); the preview JPGs were not committed because of the failure above. So the look (emphasis and dimming, the hero result moment, no overflow at 3 and 8 rows) is not confirmed by eye. Re-run `kit-versus` from the Actions tab, then check `docs/previews/kit-versus`.
- The per-check numbers of the `qa` job (contrast ratios, safe-area and layout-lint findings) were not read; only the job's green status is known.
- Motion (stagger, drift, idle loop) is not checked beyond the pure-function tests; no video was watched.
- The workflow was not re-run after the ffmpeg fix.
