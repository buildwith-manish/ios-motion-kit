# kit-value-shift: progress

Goal: extend the existing `valueChange` scene so it can tell "what an amount is worth after adjusting"
("$50K -> $43.8K in this city", "$100K -> $115K in these states"), for gains and losses, in 16:9 and 9:16.
Work is on `main`; the scene stays `valueChange` (no parallel scene).

## Step 1: audit of `valueChange` (`ValueChangeScene`, `src/kit/scenes/dataStoryTemplates.tsx`)

Props today (`ValueChangeSceneData`, `src/kit/scenes/types.ts`): `title`, `label`, `from`, `to`, `format?`,
`deltaMode?` (`percent` | `absolute`), `invert?`, `choreo?`, plus the shared scene options
(`cameraMove`, `motionTier`, `plate`, `object`, `layout`, `transition`, `atmosphere`).

### What it already does
| Item on the list | State | Where |
|---|---|---|
| Count-up number | Done, with one difference: `NumberText` odometer roll from `from` to `to` over 1.4 s starting 0.8 s into the scene. The roll is on the iOS system ease curve (`iosEase`), not a spring; `NumberText` has no `ease` prop. | `ValueChangeScene`, `text/numberRoll.ts` |
| Change chip, gain/loss colour | Done. `Delta` resolves direction and tone (positive/negative from theme semantic colours); `invert` flips them when lower is better; `deltaMode` percent/absolute, absolute forced when `from` is 0; sign shown. | `dataviz/Delta.tsx` |
| Landing pulse | Done. `emphasize()` scale bump when the roll lands; chip drops in on `enterStack` 0.15 s later. | `ValueChangeScene` |
| Formats | Done. `consistentFormat([from, to])` so both ends share unit and decimals. | `text/consistentFormat.ts` |
| Title + label | Done. Title above a hero glass card (`StoryFrame`), label above the number. | `StoryFrame` |
| Entrance stagger | Only opt-in (`choreo`): staggers title and card, not the elements inside the card. | `StoryFrame` |
| Slow camera push | Available on every scene through `cameraMove: 'slowPush'` (`CameraMoveLayer`); not set by default. | `SceneSequence.tsx` |
| Bad-data errors | None for this type: `validateMapScene` / `validateChartScene` do not cover `valueChange`. `NaN` would reach the renderer. | `scenes/sequence.ts` |
| Portrait / landscape | Works (single centred column in the hero card); no layout tuned for the extra fields below. | |

### What is missing against the list
1. **Subtitle naming the place and the reason** (tax, rent, inflation): missing.
2. **Optional small map or city pin**: missing (the map components need `FlyMap` and baked data; this scene must not).
3. **Optional "worth" framing line** (e.g. "what $50K is worth in Hubballi after rent"): missing.
4. **Optional 2-3 labelled adjustments that explain the change**: missing.
5. **Validation**: finite `from`/`to`, adjustment count and values, clear error naming the scene before rendering: missing.
6. **Idle loop with per-element timing offsets**: missing.
7. **Per-element staggered spring entrance** inside the card (not only title/card): missing.
8. Count-up on a spring: partial (see table). `NumberText` is outside this template's files, so the roll stays on its
   ease curve unless that is changed separately; recorded under "Not verified" / notes at the end.

### Plan
Steps 2-6 of the task, all additive and optional so existing data files keep working.

## Built and checked
(filled in at step 6)

## Not verified
(filled in at step 6)
