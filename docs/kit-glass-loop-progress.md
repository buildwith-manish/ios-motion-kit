# kit-glass-loop progress

Work on `main`, one commit per step (prefix `kit-glass-loop:`).

## Built and checked

| Step | What | How it was checked |
|---|---|---|
| 1 Contrast | midnight card and sheet text passes 4.5:1 on every worst-case backdrop; no colour changed. Tightest margin: tertiary text on the card over the accent orb, 4.56. | `tests/kit/glassContrastMidnight.test.ts` with the qa pixel tools (Vitest). |
| 2 Tier separation | optional `tierFillGain` recipe knob, midnight retuned: lightness ladder chip > pill > card > sheet. Neighbouring tiers were 1.004:1 apart over the bright orbs. | `tests/kit/glassTierSeparationMidnight.test.ts` (Vitest). Steps are at least 1.10:1 after step 3. |
| 3 Real backgrounds | `GlassBackdropsDemo.tsx`: tiers over the baked US map and a real line chart. `glassRetention` (qa) showed the sheet keeping only 0.36-0.46 of the backdrop detail; recipe retuned so every tier keeps at least 0.5 while separation and contrast still pass. | Numbers only (compositing maths, ignores blur and saturate). Not a render. |
| 4 Loop helpers | `shimmerLoopState` (+ `Glass` `shimmerEvery` / `shimmerPhase`), `phaseOffset` + `idleDriftAt` / `heartbeatAt` / `microEventAt`, `loopLengthCheck` and `loopSeam` in qa. | 17 Vitest tests. |
| 5 Demo | `Kit-GlassLoop-Demo` and `Kit-GlassLoop-Demo-Vertical` (entry `src/kit/demo/glassLoopEntry.tsx`, 30 fps, 16 s: map 3 s, chart 3 s, 10 s loop scene; periods 10 / 2 / 2.5 / 5 s all divide 10 s). `glassBackdropsEntry.tsx` renders the map + chart part alone. The step 5 files were lost with the earlier sandbox and rewritten from the pushed helpers. | `tests/kit/glassLoopDemo.test.ts`: loop length and state seam clean at 30 and 60 fps (Vitest). |
| 6 Stills and report | workflow `kit-glass-loop` (workflow_dispatch) + `scripts/kit_glass_loop_report.mts`: before (commit a58fd1f + the backdrop demo files) and after stills of the map and chart scenes, loop first/last frame pixel comparison, seconds per frame (budget 1.5 s), previews and timings committed to `docs/previews/kit-glass-loop`. | `tsc --noEmit` run once on the tree (see below). The workflow has not run. |

`tsc --noEmit` (run once, before this commit) reported one error, in the step 1 test (readonly `Rgb` passed where `RGB` is needed). It is fixed in the step 6 commit; Vitest passes on the four glass test files (29 tests). tsc was not run a second time, so the fix is not confirmed by tsc.

## Not verified

- No look is confirmed. No Actions-rendered still has been seen, so tier separation and glass over the map and chart are not claimed as improved. The numbers above are proxies.
- The workflow and the report script have never run: the push token is for git only and cannot dispatch workflows. Someone has to trigger `kit-glass-loop` in the Actions tab. The before-tree worktree step and the `tsx` script are untested.
- Seconds per frame is not measured.
- The loop seam is checked on state numbers only; the pixel seam comes from the workflow.
- The midnight glass change will probably fail the committed visual baselines in `tests/visual`; they can only be refreshed in CI.
- `tests/kit/episode.test.ts` fails on the untouched tree too (expects `['title']`, gets `['title', 'data']`); not touched.
- The two new demos are not in the `kit-main-ci.yml` / `kit-pr.yml` matrices (CLAUDE.md asks for that); the stills run through `kit-glass-loop` instead.
- Rotate the GitHub token that was pasted in plain text.
