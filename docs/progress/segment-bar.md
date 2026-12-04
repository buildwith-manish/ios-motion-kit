# segment-bar

Decision: `StackedBar` throws on negative values and has no hero/min-sliver, and `breakdown` already has two data forms,
so `SegmentBar` is a new component (reusing `stackedShares`, Glass, springs) and the scene is a new `budgetBar` type.

- [x] Part 1: pure geometry `charts/segmentBar.ts` (shares, min sliver, negative remainder, hero rect) + `tests/kit/segmentBar.test.ts`
- [ ] Part 2: `SegmentBar.tsx` (glass bar, mini mode, staggered springs, hero overshoot, magnifier, loss tone + minus + arrow), charts demo + README
- [ ] Part 3: `budgetBar` scene (types.ts, templates.tsx, SceneSequence.tsx, project sceneTypes), SceneDemo + scenes README, CHANGELOG, tag `segment-bar-v1`
