# segment-bar

Decision: `StackedBar` throws on negative values and has no hero/min-sliver, and `breakdown` already has two data forms,
so `SegmentBar` is a new component (reusing `stackedShares`, Glass, springs) and the scene is a new `budgetBar` type.

- [x] Part 1: pure geometry `charts/segmentBar.ts` (shares, min sliver, negative remainder, hero rect) + `tests/kit/segmentBar.test.ts`
- [x] Part 2: `SegmentBar.tsx` (glass bar, mini mode, staggered springs, hero overshoot, magnifier, loss tone + minus + arrow), charts demo + README
- [x] Part 3: `budgetBar` scene (types.ts, templates.tsx, SceneSequence.tsx, project sceneTypes), SceneDemo + scenes README, CHANGELOG, tag `segment-bar-v1`

## What shipped

- Part 1: `charts/segmentBar.ts` (`segmentBarLayout`, `heroSegmentRect`, `resolveSegmentValues`, `minSliverWidth`,
  `clampSliver`), `tests/kit/segmentBar.test.ts`.
- Part 2: `charts/segmentMotion.ts` (staggered springs, hero overshoot, sizing; `MAGNIFIER_LEADER`, `magnifierTopRoom`),
  `charts/SegmentBar.tsx` (glass bar, hero tone, loss tone + minus + arrow, magnifier, `mini`, `heroLine`), a slide in
  `Kit-Charts-Demo`.
- Part 3: scene type `budgetBar` (`scenes/types.ts`, `scenes/budgetBar.ts` pure helpers, `scenes/budgetBarScene.tsx`,
  `SceneSequence.tsx`, `project/sceneTypes.ts`), `budgetBarHeroRect` for morph targets, three demo scenes in
  `SceneDemo.tsx` plus `Kit-Budget-Demo[-Vertical]` (`budgetSample.json`), tests in `tests/kit/budgetBar.test.ts`,
  README + CHANGELOG, tag `segment-bar-v1`.
