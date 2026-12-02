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

## Built and checked
(filled in at step 6)

## Not verified
(filled in at step 6)
