# Tasks 3–8

Work on `main` only. Tasks 1 and 2 are already tagged; leave their files unchanged.

## Task 3 — impact-punch

- [x] Part 1: inspect existing motion/audio patterns; add pure impact math and tests.
- [x] Part 2: add `Impact` and export the component and helper.
- [x] Part 3: wire opt-in scene timing, calm-tier behavior, and a fitting existing sound cue if available.
- [x] Part 4: add the demo and README/CHANGELOG entries; run the requested local checks.
- [x] Release: pushed `5368261`, watched green `kit-main-ci`, `kit-pr`, and `typecheck`, then tagged and pushed `impact-punch-v1`.

## Task 4 — toggle-stretch

- [x] Part 1: inspect existing toggle/text patterns; add toggle geometry and tests.
- [x] Part 2: add opt-in thumb stretch and `ToggleSwap`; export the new API.
- [x] Part 3: add the example to the existing UI demo.
- [x] Part 4: update the UI README and CHANGELOG; run the requested local checks.
- [x] Release: pushed `4c476f4`, watched green `kit-main-ci`, `kit-pr`, and `typecheck`, then tagged and pushed `toggle-stretch-v1`.

## Task 5 — number-to-bar

- [x] Part 1: inspect existing morph declarations; add pure morph state and tests.
- [x] Part 2: add `NumberToBar` and export it.
- [x] Part 3: add opt-in morph kind and scene wiring, then add the existing morph-demo slide.
- [x] Part 4: update the morph README and CHANGELOG; run the requested local checks.
- [x] Release: pushed `80d57dd`, watched green `kit-main-ci`, `kit-pr`, `typecheck`, and Map scenes, then tagged and pushed `number-to-bar-v1`.

## Task 6 — map-flight-pitch

- [x] Part 1: inspect map camera, pin, and validation patterns; add pitch/bearing and drop math with tests.
- [x] Part 2: add pin drop rendering and scene dimming.
- [x] Part 3: wire optional map scene props, validation, and the existing map demo.
- [x] Part 4: update map docs and CHANGELOG; run the requested local checks.
- [x] Release: pushed `891d0fe`, watched green `kit-main-ci`, `kit-pr`, and typecheck plus the Map scenes render on `c30b16a`, then tagged and pushed `map-flight-pitch-v1`.

## Task 7 — dot-grid

- [x] Part 1: add pure dot-grid ordering/layout/reveal math and tests.
- [x] Part 2: add `DotGrid` and exports.
- [x] Part 3: add and validate the `dotGrid` scene; wire landscape and vertical demos.
- [x] Part 4: update scene/chart docs and CHANGELOG; run the requested local checks.
- [x] Release: pushed `34bfb13`, watched green `kit-main-ci`, `kit-pr`, typecheck and Map scenes, then tagged and pushed `dot-grid-v1`.

## Task 8 — app-screen

- [x] Part 1: inspect device/text/video patterns; add pure typing, cursor, layout, and capture-state helpers with tests.
- [x] Part 2: add `AppScreen` and exports.
- [x] Part 3: wire the `device` scene option and Device demo.
- [x] Part 4: update device docs and CHANGELOG; run the requested local checks.
- [ ] Release: commit the task's final change with `[qa]`, push, watch CI, and tag `app-screen-v1` after it passes.

## Decisions and findings

- Initial checkout was empty; cloned `buildwith-manish/ios-motion-kit` on `main` and fast-forward checked it. Working tree was clean.
- Task 3 check-first: no existing `Impact` component or `impactAt` helper. `handheld` is deterministic in seconds; `motionTier` exposes `calm`; the existing `impact-soft` SFX family fits, so reuse it in `impactCue(at)`.
- Task 3 part 1: added `impactAt`, the tier gate helper, and the requested pure tests. Focused local Vitest is unavailable because this checkout has no `node_modules`/Vitest; no install was attempted inside the submodule.
- Task 3 part 2: added a CSS-transform-only wrapper, module exports, and token-lint coverage for `src/kit/motion`; `npm run kit:token-lint` passes.
- Task 3 part 3: wired `impactAt` to hook/stat/valueChange targets, passed the resolved `motionTier`, validated scene-relative time props, reused `impact-soft` via `impactCue(at)`, and added a neutral Motion demo slide.
- Task 3 part 4: module/scene/audio docs and the single `impact-punch-v1` changelog section are in place. Focused test (7/7), token lint, contrast, static iOS and style checks pass. Full tsc remains CI-only.
- Task 3 resolver decision: the required `impact.ts` / `Impact.tsx` names trigger a case-path collision. `.js` failed Webpack; explicit `.ts` failed TypeScript in video repos; the barrel's `./Impact` also resolved to `impact.ts`. Fix round 3 moves implementation to `ImpactComponent.tsx`, keeps `Impact.tsx` as its re-export, and exports the unique module path.
- Task 3 release checkpoint: pushed `4cd51f1`, fix round 1 `cb6a750`, fix round 2 `a16b4fb`, and fix round 3 `5368261` to `main`. Round 1 exposed consumer-tsconfig errors and a final-scene outgoing transition; round 2 passed kit typecheck/unit but failed esbuild's figures check at the barrel import. Round 3 passed focused tests (7/7), token lint, contrast and static iOS locally; `kit-main-ci`, `kit-pr`, and `typecheck` passed and `impact-punch-v1` was pushed.
- Task 4 check-first: the UI has `Toggle` but no `ToggleSwap` or thumb-geometry helper. `springProgress` clamps to 0..1, `NumberText` and `NumberToWord` already cover number/string swaps, and the icon registry has `arrow-down`; use token-backed `toneColor` with a spring-driven `color-mix` for the tone transition.
- Task 4 part 1: added pure `toggleThumbGeometry` (default geometry matches current Toggle) and tests; all 4 focused tests pass.
- Task 4 part 2: added `stretch` (off by default), `ToggleSwap`, and UI module exports. Negative tone uses token color, a minus sign, and the existing down arrow.
- Task 4 part 3: added a stretched Toggle beside a numeric ToggleSwap in the existing UI demo.
- Task 4 part 4: updated the UI README and added one `toggle-stretch-v1` changelog section. Focused tests (4/4), token lint, contrast, static iOS, and style checks pass.
- Task 4 release checkpoint: CI passed for `4c476f4`; annotated `toggle-stretch-v1` is on origin.
- Task 5 check-first: existing morph links animate rects with `sharedElement`; `budgetBarHeroRect` returns the exact segment target. No number-to-bar component exists. Use the existing velocity-carrying spring helper and keep the default `rect` morph path unchanged.
- Task 5 part 1: added pure `numberToBarState` with exact endpoints, a spring-driven first-40% number fade, and an initial-velocity input; the requested four tests are in place.
- Task 5 part 2: added the transform/opacity-only `NumberToBar` wrapper and module exports; the morph folder now participates in token lint.
- Task 5 part 3: added validated `kind?: 'rect' | 'numberToBar'`, scene rendering through `NumberToBar`, and a `Kit-Morph-Demo` pair that targets `budgetBarHeroRect`; the default rect morph keeps its original render branch.
- Task 5 docs decision: there was no morph module README, so added `src/kit/morph/README.md` with the module API table and linked it from the scenes README.
- Task 5 part 4 checks: `numberToBar.test.ts` passes (6/6), token lint, contrast, and static iOS checks pass. Style check passes against the sample project; the default command has no root `video.project.json` to inspect. Full typecheck is left to CI.
- Task 5 push checkpoint: final commit `c8b65e5` is on `main`; CI typecheck failed because `numberToBarDuration` inferred `response` as literal `0.5`. Fix round 1 explicitly types it as `number`.
- Task 5 fix checkpoint: fix round 1 `60d0ac9` is on `main`; its typecheck passes. Map scenes exposed an invalid demo budget bar (non-hero `remainder`); fix round 2 `80d57dd` changes it to an explicit neutral value. Its manually dispatched Map scenes run passed; `kit-main-ci`, `kit-pr`, and typecheck are green. `number-to-bar-v1` is tagged and pushed.
- Task 6 check-first: `flightPlan` spring-samples x/y/zoom but has no pitch or bearing; reuse `Tilt3D` (`rotateX` / `rotateY`) for scene pitch and bearing. `MapPin` already has a legacy spring drop and ripple, so leave that output unchanged when new `drop` is unset; add the cinematic spring landing and theme-colored ground shadow behind the opt-in. `FlyToCityScene` builds country/metro legs; use its existing `mapScenesDemoData` example. `validateMapScene` currently reports `Scene "<id>"`; add project issue paths too so new `video.project.json` props report file, path and message.
- Task 6 part 1: added optional per-leg pitch/bearing segments sampled on a spring (the legacy `flightPlan` result and keyframes stay identical when unset), plus pure landing-time pin drop/shadow geometry. The focused map suite passes (26/26); token lint passes with the two new pure files included.
- Task 6 part 2: `MapPin drop` opts into the landing-timed spring and growing theme-colored ground shadow; unset keeps the old rendering. `FlyMap dimOthers` uses a theme overlay between base map layers and the highlighted outline/pin overlays, with a spring release from the pre-flight dim. Map tests pass (27/27); token lint passes with all three new pure helpers included.
- Task 6 part 3: wired scene-level pitch/bearing through the existing `Tilt3D`, pre-flight dimming through `FlyMap`, and per-pin `drop`; added typed scene props plus range/boolean checks in both map and project validation with file/path errors. `Kit-MapScenes-Demo` now exercises all three options. Map tests pass (28/28).
- Task 6 part 4: updated map and scene API tables, map progress notes, and one `map-flight-pitch-v1` CHANGELOG section. Map tests pass (28/28); token lint, contrast, static iOS, and style check with the sample project pass. Full typecheck remains CI-only.
- Task 6 push checkpoint: final attempt `c30b16a` exposed a test-fixture type error; fix round 1 is `891d0fe`.
- Task 6 CI failure: standalone typecheck on `c30b16a` rejected `geoIdentity()` in the tests because its type is not `GeoProjection`. Fix round 1 changes the fixture to `geoAlbersUsa()`; no other failure was reported.
- Task 6 fix checkpoint: fix round 1 `891d0fe` passed `kit-main-ci`, `kit-pr`, and typecheck; the Map scenes render on `c30b16a` passed too.
- Task 6 release checkpoint: `kit-main-ci`, `kit-pr`, and typecheck passed on `891d0fe`; Map scenes rendered landscape, portrait and 4K successfully on `c30b16a`. Annotated tag `map-flight-pitch-v1` is on origin.
- Task 7 check-first: no `DotGrid` or `dotGrid` scene exists. `Ring` and `GaugeChart` draw arcs, while `budgetBarScene` supplies the pure layout/validator + SceneSequence wiring pattern. Reuse the existing `Kit-StateMap-Demo` and `Kit-StateMap-Demo-Vertical` pair in `SceneDemo.tsx`; `microEventAt` provides a deterministic per-index phase for question dots.
- Task 7 part 1 decisions: allow a question dot to also be hollow (both are unlit); cap configurable grids at 900 dots to bound plain-div rendering; cap reveal stagger so the last lit-dot start is at or before `start + revealSeconds`. The focused pure suite passes (5/5).
- Task 7 part 2: added the plain-div `DotGrid` component, count roll and per-question pulse, plus charts exports and token-lint entries. Kept the requested public `DotGrid.tsx` as a re-export of `DotGridComponent.tsx` to avoid a case-path collision with `dotGrid.ts`; 5 pure tests and token lint pass.
- Task 7 part 3: added the `dotGrid` scene and project/path validation, wired `SceneSequence`, and appended a neutral example to the existing `Kit-StateMap-Demo[-Vertical]` pair. This reuses both existing orientations without adding a composition. Map-grid and episode parity tests pass (18/18); token lint passes.
- Task 7 part 4: updated chart/scene README tables and added the single `dot-grid-v1` CHANGELOG section. Focused tests, token lint, contrast, static iOS, and sample-project style checks pass; full typecheck remains CI-only.
- Task 7 release checkpoint: `kit-main-ci`, `kit-pr`, typecheck and Map scenes all passed on `34bfb13`; annotated tag `dot-grid-v1` is on origin.
- Task 8 check-first: no `AppScreen` exists. `DeviceFrame` exposes its screen through `deviceGeometry(h).screen`; `DeviceScene` currently supports lock screen and wallet card, and `NumberText` takes `frame` plus seconds-based `start`. There is no existing `OffthreadVideo` usage; `staticFile` is only used to load baked map data. Reuse `Kit-Device-Demo[-Vertical]`; `capture.src` will resolve relative paths under `public/`, and `startFrom` stays seconds before conversion to Remotion's frame trim.
- Task 8 API decision: use the existing device scene `title` as the mock screen title; hide the duplicated outer title for the mock, but keep the scene title outside when a capture replaces the mock. Scene field/result `at` values are relative seconds and the template offsets them by the scene start.
- Task 8 part 1: added seconds-based typing and cursor math, a 1.5-second field cap, device-screen row layout, and capture/mock state selection. Focused tests pass (5/5); `startFrom` remains seconds in the public helper.
- Task 8 part 2: added `AppScreen` with themed form rows, deterministic typing/cursor, rolling result and `OffthreadVideo` capture replacement. Relative `capture.src` paths use `staticFile`; `startFrom` converts seconds to Remotion trim frames. The public `AppScreen.tsx` re-exports `AppScreenComponent.tsx` to avoid a case-path collision with `appScreen.ts`.
- Task 8 part 3: added `appScreen` to the `device` scene, project and sequence validation, and the existing landscape/vertical Device demo. App-screen, device-geometry and episode tests pass (26/26); token lint passes.
- Task 8 part 4: updated device README/API docs and added one `app-screen-v1` CHANGELOG section. Focused tests, token lint, contrast, static iOS and sample-project style checks pass; full typecheck remains CI-only.
- Task 8 CI rounds: initial commit `43d8a68` failed TypeScript on the validation callback return and fractional `space()` keys; fix round 1 `3379592` corrected both. `kit-pr` then failed `kit_no_device_chrome.mjs` because the `DeviceSceneData` comment used “device frame”; fix round 2 rewords it as “same box”. The failed-log command returned “logs will be available when it is complete” while other jobs were still running.
- Task 5 resolver decision: the requested `numberToBar.ts` / `NumberToBar.tsx` filenames collide in case-sensitive bundlers, so their public files re-export internal `numberToBarMath.ts` / `NumberToBarComponent.tsx` modules; the barrel imports the unique names.
