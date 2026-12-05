# Tasks 3–8

Work on `main` only. Tasks 1 and 2 are already tagged; leave their files unchanged.

## Task 3 — impact-punch

- [x] Part 1: inspect existing motion/audio patterns; add pure impact math and tests.
- [x] Part 2: add `Impact` and export the component and helper.
- [x] Part 3: wire opt-in scene timing, calm-tier behavior, and a fitting existing sound cue if available.
- [x] Part 4: add the demo and README/CHANGELOG entries; run the requested local checks.
- [ ] Release: commit the task's final change with `[qa]`, push, watch CI, and tag `impact-punch-v1` after it passes.

## Task 4 — toggle-stretch

- [ ] Part 1: inspect existing toggle/text patterns; add toggle geometry and tests.
- [ ] Part 2: add opt-in thumb stretch and `ToggleSwap`; export the new API.
- [ ] Part 3: add the example to the existing UI demo.
- [ ] Part 4: update the UI README and CHANGELOG; run the requested local checks.
- [ ] Release: commit the task's final change with `[qa]`, push, watch CI, and tag `toggle-stretch-v1` after it passes.

## Task 5 — number-to-bar

- [ ] Part 1: inspect existing morph declarations; add pure morph state and tests.
- [ ] Part 2: add `NumberToBar` and export it.
- [ ] Part 3: add opt-in morph kind and scene wiring, then add the existing morph-demo slide.
- [ ] Part 4: update the morph README and CHANGELOG; run the requested local checks.
- [ ] Release: commit the task's final change with `[qa]`, push, watch CI, and tag `number-to-bar-v1` after it passes.

## Task 6 — map-flight-pitch

- [ ] Part 1: inspect map camera, pin, and validation patterns; add pitch/bearing and drop math with tests.
- [ ] Part 2: add pin drop rendering and scene dimming.
- [ ] Part 3: wire optional map scene props, validation, and the existing map demo.
- [ ] Part 4: update map docs and CHANGELOG; run the requested local checks.
- [ ] Release: commit the task's final change with `[qa]`, push, watch CI, and tag `map-flight-pitch-v1` after it passes.

## Task 7 — dot-grid

- [ ] Part 1: add pure dot-grid ordering/layout/reveal math and tests.
- [ ] Part 2: add `DotGrid` and exports.
- [ ] Part 3: add and validate the `dotGrid` scene; wire landscape and vertical demos.
- [ ] Part 4: update scene/chart docs and CHANGELOG; run the requested local checks.
- [ ] Release: commit the task's final change with `[qa]`, push, watch CI, and tag `dot-grid-v1` after it passes.

## Task 8 — app-screen

- [ ] Part 1: inspect device/text/video patterns; add pure typing, cursor, layout, and capture-state helpers with tests.
- [ ] Part 2: add `AppScreen` and exports.
- [ ] Part 3: wire the `device` scene option and Device demo.
- [ ] Part 4: update device docs and CHANGELOG; run the requested local checks.
- [ ] Release: commit the task's final change with `[qa]`, push, watch CI, and tag `app-screen-v1` after it passes.

## Decisions and findings

- Initial checkout was empty; cloned `buildwith-manish/ios-motion-kit` on `main` and fast-forward checked it. Working tree was clean.
- Task 3 check-first: no existing `Impact` component or `impactAt` helper. `handheld` is deterministic in seconds; `motionTier` exposes `calm`; the existing `impact-soft` SFX family fits, so reuse it in `impactCue(at)`.
- Task 3 part 1: added `impactAt`, the tier gate helper, and the requested pure tests. Focused local Vitest is unavailable because this checkout has no `node_modules`/Vitest; no install was attempted inside the submodule.
- Task 3 part 2: added a CSS-transform-only wrapper, module exports, and token-lint coverage for `src/kit/motion`; `npm run kit:token-lint` passes.
- Task 3 part 3: wired `impactAt` to hook/stat/valueChange targets, passed the resolved `motionTier`, validated scene-relative time props, reused `impact-soft` via `impactCue(at)`, and added a neutral Motion demo slide.
- Task 3 part 4: module/scene/audio docs and the single `impact-punch-v1` changelog section are in place. Focused test (7/7), token lint, contrast, static iOS and style checks pass. Full tsc remains CI-only.
- Task 3 resolver decision: the required `impact.ts` / `Impact.tsx` names trigger a case-path collision. `.js` failed Webpack; explicit `.ts` failed TypeScript in video repos; the barrel's `./Impact` also resolved to `impact.ts`. Fix round 3 moves implementation to `ImpactComponent.tsx`, keeps `Impact.tsx` as its re-export, and exports the unique module path.
- Task 3 release checkpoint: pushed `4cd51f1`, fix round 1 `cb6a750`, and fix round 2 `a16b4fb` to `main`. Round 1 exposed consumer-tsconfig errors and a final-scene outgoing transition; round 2 passed kit typecheck/unit but failed esbuild's figures check at the barrel import. Round 3 passed focused tests (7/7), token lint, contrast and static iOS locally; no tag yet.
