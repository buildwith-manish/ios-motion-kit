# Changelog

Newest first. One section per tag; features that were never tagged are listed under their commit range. "Migrating" = what a video repo that uses this kit as a submodule must do. Bump the kit in a video repo with:
`git -C kit fetch --tags && git -C kit checkout <tag> && git add kit && git commit -m "kit <tag>"` (then `npm ci --prefix kit` if kit/package-lock.json changed).

## app-screen-v1

Adds a generic app screen for the device frame. Fields type in deterministically, then a result rolls up with
`NumberText`; an optional recording replaces the mock screen inside the same screen box.

- New pure typing, cursor, screen-layout and capture helpers in `src/kit/device/appScreen.ts`, plus `<AppScreen>`.
- The `device` scene accepts `object: 'appScreen'`, with generic `fields`, `result` and optional `capture`.
- Demo: `Kit-Device-Demo[-Vertical]`. Tests: `tests/kit/appScreen.test.ts`.

Migrating: none. Existing `device` scenes retain `lockScreen` as their default object.

## dot-grid-v1

Adds a spring-revealed dot-count grid with ripple, row-major and deterministic seeded reveal orders. Lit dots use the
theme accent; unlit dots are neutral, with optional hollow and question-mark states. The count rolls from zero with
`NumberText`, and question dots pulse on deterministic per-dot phases.

- New pure helpers and `<DotGrid>` in `src/kit/charts/`; new `dotGrid` scene in `src/kit/scenes/`.
- The example runs in the existing `Kit-StateMap-Demo[-Vertical]` compositions. Tests: `tests/kit/dotGrid.test.ts`.

Migrating: none. The scene is additive; no existing scene enables it.

## map-flight-pitch-v1

Adds opt-in spring pitch and bearing to map flight legs, a landing-timed spring pin drop with a growing ground shadow,
and a pre-flight dim that clears as the camera starts moving. `Tilt3D` renders the camera orientation, and the dim layer
uses theme tokens and opacity.

- `FlightLeg` accepts `pitch` (0..60 degrees) and `bearing` (-180..180 degrees); `flyToCity` scenes can set either for
  all legs. With both omitted, existing camera keyframes and rendering stay unchanged.
- `MapPin drop` opts into a spring that lands at its `at` time. `dimOthers` (0..0.6) dims base layers and supporting
  overlays while keeping pins and the highlighted outline clear.
- Demo: `Kit-MapScenes-Demo[-Vertical]`. Tests: `tests/kit/mapScenes.test.ts`.

Migrating: none. All scene options default off; `MapPin` keeps its current motion unless `drop` is set.

## number-to-bar-v1

An opt-in morph that carries a number's box into a theme-colored bar segment. The box travels on a spring; its number
fades and scales down while the segment fill appears, with the final geometry matching the target rect.

- New `numberToBarState` pure helper and `<NumberToBar>` component in `src/kit/morph/`.
- Scene `morph.kind` accepts `rect` (the unchanged default) or `numberToBar`; the `Kit-Morph-Demo` number lands on a
  `budgetBarHeroRect`.
- Tests: `tests/kit/numberToBar.test.ts`.

Migrating: none. Existing scenes keep the rectangle morph unless they opt in with `kind: 'numberToBar'`.

## toggle-stretch-v1

An opt-in stretch for the existing iOS toggle thumb, plus a value swap that keeps the switch and its changing number
visually linked. `toggleThumbGeometry` preserves the original geometry when stretch is off and clamps the thumb inside
the track while it travels.

- `Toggle` accepts `stretch` (default false); `ToggleSwap` rolls numbers with `NumberText` and swaps strings with
  `NumberToWord`.
- Tone changes follow a spring; a negative destination uses the semantic negative tone with a minus sign and down arrow.
- Demo: `Kit-Ui-Demo[-Vertical]`. Tests: `tests/kit/toggleGeometry.test.ts`.

Migrating: none. Existing toggles retain their previous layout unless `stretch` is enabled.

## impact-punch-v1

A small, deterministic haptic-style punch for a hero beat. `impactAt(t, at, opts?)` is seconds-based, uses a damped
oscillation, and hard caps scale change at 1.5% and shake at 3 px. `<Impact>` applies the translation and scale with a
wrapper transform only; it adds no filter and the calm motion tier disables it.

- Optional `impactAt` seconds on `hook`, `stat` and `valueChange` scenes; existing scenes remain unchanged when omitted.
- `impactCue(at)` reuses the `impact-soft` family and aligns its loudest sample to the beat.
- Demo slide: `Kit-Motion-Demo`. Tests: `tests/kit/impact.test.ts`.

Migrating: none. The scene option and component effect both default off.

## reveal-stack-v1

An opt-in card-stack reveal for countdown rankings and stats. New `RevealStack` and `RankCard` live in
`src/kit/reveal/`, with pure depth geometry, reveal timing and per-card variation helpers. Cards scale and offset by
depth, fade behind the active card, slam in on an iOS spring and push the previous card back one depth.

- `RankCard` provides rank, optional `MonogramTile` with a theme-tint border, title, hero-number and children slots.
- `stack: true` on `stat` and countdown `ranking` scenes enables the new presentation; `stackOptions` controls
  `maxVisibleDepth`, `orientation` (`stack`, `topRail`, `bottomRail`) and `variation` (`none`, `alternate`, `left`,
  `right`). The existing ranking list and `CountdownRail` remain the defaults and continue to work with `rail: true`.
- Demo compositions: `Kit-RevealStack-Demo`, `Kit-RevealStack-Demo-Vertical`; tests: `tests/kit/revealStack.test.ts`.

- Completion fixes: the active card paints above the deck; rapid reveals retain entry continuity; stat cards advance
  only at their scheduled times. Direct state options are validated and the reveal module participates in token/iOS lint.
- Regression coverage includes stacking order, depth limits, 24/30/60 fps, both vertical rails and nonzero scene starts.
- CI housekeeping: preview JPGs fit the 5 MB budget, visual baselines use the required 480-wide format, and the
  stale tokens expectation is refreshed from CI. Existing comparison thresholds stay unchanged.

Migrating: none. `stack` defaults to off and existing scenes render unchanged.

## segment-bar-v1

One glass bar for a total split into labelled segments, and a `budgetBar` scene that puts it on screen. Everything is
additive: no existing component, scene or data file changes. Progress: docs/progress/segment-bar.md.

- New `SegmentBar` (`src/kit/charts/SegmentBar.tsx`): a total split into segments, one of them the hero (usually what is
  left). Hero accent, other segments neutral theme tones; the hero lands last on the shared hero spring; a negative hero
  keeps true scale, overflows past the total tick and shows a minus and a down arrow; `mini` for cards, `magnifier` for a
  sliver hero, `heroLine={false}` when a scene shows the figure elsewhere.
- New pure geometry and motion (`charts/segmentBar.ts`, `charts/segmentMotion.ts`): `segmentBarLayout`,
  `fittedSegmentBarWidth`, `heroSegmentRect`, `resolveSegmentValues`, `minSliverWidth`, `clampSliver`,
  `segmentProgress`, `heroStartTime`, `segmentSettleTime`, `magnifierTopRoom`.
- New scene type `budgetBar`: `{type: 'budgetBar', title, total, segments, hero?, format?, minSliverPx?,
  minSliverFraction?, magnifier?, totalLabel?, choreo?}` — section title, rolling hero figure, `SegmentBar` full width,
  optional caption. Scene default `minSliverFraction: 0.04` when there is a hero (the component default stays off).
  `budgetBarHeroRect(theme, scene)` gives the hero segment's rect for `morph {id, fromRect, toRect}`.
  `validateBudgetBar` runs from `layoutSceneSequence`. Registered in `EPISODE_SCENE_TYPES` / `EPISODE_REQUIRED_FIELDS`.
- Demos: `Kit-Budget-Demo[-Vertical]` (normal, tiny and negative remainder), three more scenes in `Kit-Scenes-Demo`, a
  `SegmentBar` slide in `Kit-Charts-Demo`. Tests: `tests/kit/segmentBar.test.ts`, `tests/kit/budgetBar.test.ts`.

Migrating: none. Nothing changed for existing scenes or components; the only edits to shared code are additive exports
(`fittedSegmentBarWidth`, `magnifierTopRoom`, `MAGNIFIER_LEADER`) and the new optional `SegmentBar` `heroLine` prop
(default true, so a bare `<SegmentBar>` draws exactly as before).

## host-reaction (untagged)

A video-agnostic "host reaction" template: a host figure rises in calm, dissolves to a second expression on a beat, holds, then slides out. The motion is the channel signature and is identical in every video. Everything is additive. Docs: `src/kit/host/README.md`; progress: `docs/progress/host.md`.

- New `src/kit/host/`: types (`Expression`, `HostLibrary`, `HostBeat`, `Presentation`, `StoryType`), pure timing (`hostTimeline`, `hostState`, `validateBeats`, `HOST_TOTAL_SECONDS = 1.55`), `pickExpression` (story to expression with an `avoid` fallback), tokens, `HostFigure` (card and cutout presentations).
- New render preset `preview-1080` in `render-presets.json`.
- Tests: `tests/kit/hostTiming.test.ts`, `tests/kit/hostStories.test.ts`.

Migrating: none. To use it, add a library at `public/host/<outfit>/<expression>.png` and a `host` config per video (see the README).

## visual-flex-v1

More visual choices, the same iOS look: style packs, chart skins and kinds, layouts, transitions and camera moves, the iOS type system, and the gallery with its two checks. Everything is additive; defaults and baselines are unchanged. Style guide: docs/style-guide.md. Migrating: nothing is required; bump the kit, then run `npm run kit:style-check` and `npm run kit:project-check` on your project file.

### P1 styles (style packs, registry, token lint)

- New `StylePack` system (`src/kit/styles/`): systemDark, systemLight, six accent tints of each, and `money`; dark and light palettes from iOS system colours, glass tier, motion personality (calm / normal / punchy), density (airy / balanced / dense).
- `look` in `video.project.json` accepts a pack name or `{extends, overrides}` (overrides: `accent`, `motion`); contrast is validated per accent. `ocean`, `aurora`, `graphite`, `paper` are unchanged.
- `Theme.style` (optional) and `styleOf(theme)`; `deltaColor`, `deltaFill`, `gainLossMark`, `densityOf`.
- Shared plumbing: name registry `src/kit/project/registries/` (one file per part), `scripts/kit_token_lint.mjs` (+ config), `scripts/kit_stylepack_check.mjs`, docs/style-pack-api.md.
- Demo: Kit-Style-Demo, Kit-Style-Demo-Vertical.

Migrating: none needed; old looks and themes render the same. To use a pack set `"look": "systemDark"` (or `{"extends": ..., "overrides": ...}`) and build the theme with `packTheme(project.look, canvas)`.

### P2 chart skins

- `skin` (`glass`, `flat`, `outline`, `gradient`, `minimal`) on `<Chart>`, marks (`LineMark`, `AreaMark`, `BarMark`, `PointMark`, `WaterfallMark`), `SectorMark`, `SlopeChart`, the `chartHeadline` scene, a scene (`skin`) and the project (`skin`). `patterns` adds print-safe hatches / dashes. Waterfall gain / loss use the style pack's semantic fills and ▲ / ▼ labels when a skin is set.
- New: `src/kit/charts/skins.ts`, `skinPaint.tsx`, `SkinDemo.tsx`, demo `Kit-ChartSkins-Demo[-Vertical]`, registry names in `registries/skins.ts`.
- Migrating: none. Unset `skin` is the original look.

### P3 more chart kinds

- `chartHeadline` scenes accept ten more `chart.kind` values: `lollipop`, `dumbbell`, `bump` (rank over time), `treemap`, `calendar` (heatmap), `gauge` (dial / ring / half), `flow` (one-level paycheck sankey), `histogram`, `bullet`, `scatter` (labeled, collision-free). Emphasis steps, labels, source line, `skin` (all five) and `patterns` work on each; gain / loss carry an arrow or sign.
- New: `src/kit/charts/more/` (pure geometry + validators + components `DumbbellChart`, `BumpChart`, `TreemapChart`, `CalendarHeatmap`, `GaugeChart`, `FlowChart`, `HistogramChart`, `BulletChart`, `LabeledScatter`), `scenes/moreChartNode.tsx`, demo `Kit-ChartMore-Demo[-Vertical]`, tests `tests/kit/moreCharts.test.ts`. Validators report `Scene "id": chart.path: message`; an unknown kind lists the valid ones.
- Migrating: none. Existing kinds (`bar`, `line`, `slope`, `waterfall`, `sector`) are unchanged.

### P4 layout variants

- New `src/kit/layouts/`: layout variants `hero`, `split`, `fullBleed`, `sidebar`, `stack` for `hook`, `takeaway`, `stat`, `comparison`, `ranking`, `neededVsEarned`; slot API (`LayoutFrame`, `layoutGeometry`) for charts to adopt later.
- Scene field `layout` (scene or `props`), registry `layout` names, `checkLayouts` + `resolveLayout`: unsupported scene type / format falls back to `default` with a `WARN` in `kit:project-check`.
- Demo `Kit-Layout-Demo[-Vertical|-Square]`, CI suite `layouts`.
- Migrating: nothing. No `layout` = unchanged output.

### P5 transitions and camera

- Four new transitions with their own personality: `fadeThroughColor` (calm), `cardFlip` (decisive), `numberMorph` (precise, counting shared figures through `<MatchedElement number>`), `slideParallax` (punchy). Pure layer functions, audited at 30/60 fps, landscape and vertical.
- Each style pack's motion personality sets the default transition (calm -> fadeThroughColor, punchy -> slideParallax, normal and the old looks -> blurDissolve, unchanged). Scenes override with `transition`.
- Three named camera moves on top of the camera rig: `slowPush`, `parallaxDrift`, `rackFocus` (scene option `cameraMove`, JSON `camera`).
- Calm tier (`motionTier: 'calm'`, automatic for calm packs): large-travel transitions are swapped for gentler ones and camera moves use half amplitude.
- `transition` now also accepts a plain name string; unknown transition / camera / tier values fail `kit:project-check` listing the valid values. Registry: `src/kit/project/registries/motion.ts`.
- Demos: `Kit-Motion-Demo[-Vertical]`, `Kit-Motion-Number[-Vertical]` (suites `motion`, `motion-number`).

Migrating: nothing to do. Defaults and old looks are unchanged; opt in with `"transition": "cardFlip"`, `"camera": "slowPush"`, `"motionTier": "calm"`. Custom code that switches over `TransitionKind` must handle the four new kinds.

### P6 iOS type system

- New `src/kit/type/`: iOS text-style scale (largeTitle..caption), optical-size tracking, opt-in `typeSystem: "ios"` (`applyTypeSystem`), tabular / gradient / outline numerals, Nunito rounded role for badges and timers, kinetic variants `trackingSettle` and `baselineCascade`.
- Bundled Inter Display 400..700 (latin + latin-ext) and Nunito 600/700 (OFL, licenses in `public/kit/fonts`), width tables `inter-display-*.json`, `nunito-*.json`; font gate loads them and `typeSystemProblems` checks them; docs/fonts.md rows.
- `metricsForTheme` / `metricsForFace` (additive); `RevealText`, `NumberText`, `NumberToWord` use the Display table only for `typeSystem: "ios"` themes.
- Names registered as `textStyle`; `typeSystem` validated by `kit:project-check`.

Migrating: nothing required, defaults are unchanged. Video repos: re-copy `public/kit/fonts` (the scaffold copies all files) to use `typeSystem: "ios"`.

### P8 gallery, checks, authoring

- `Kit-Gallery[-Vertical|-Square]`: one still per pack, skin, chart type and layout; `npm run kit:gallery` builds the contact sheet through `kit:review` (CI artifact `gallery-contact-sheet`); also a QA suite.
- `npm run kit:style-check`: validates look, skin, layout, type usage of a project file (valid values listed in errors); warns on more than one pack, more than 2 skins, hard-coded colours.
- `npm run kit:ios-check`: iOS fidelity rules (fonts, weights, tabular figures, one accent, hairlines, card radii, easing, glow, Apple assets) with a per-scene table in the CI summary; `--static-only` runs in the fast job.
- `templates/video/video.project.styled.json`: sample project using a non-default pack, skin, layout and the iOS type system.
- docs/style-guide.md; docs/how-to-build-a-video.md and CLAUDE.md updated.

Migrating: nothing to change. Existing video repos keep working; run `npm run kit:style-check` on your project file to see warnings.

## channelpack-v1

Adds `src/kit/brand/`: `ChannelPack` (palette, look preset, fonts from docs/fonts.md, intro/outro stings, monogram lockup), `validateChannelPack`, `channelTheme(pack, mode)`, `Thumbnail` (1280x720) and `ChannelLockup`; `npm run kit:thumb -- --project <file>` (CI). Migrating: none (additive).

## episode-compiler-v1

Adds `src/kit/project/` (`video.project.json` schema, `checkEpisode`, `compileEpisode`, presets `countdown-short` / `before-after` / `top-10-recap`), `npm run kit:project-check`, `npm run kit:episode -- new|build`, `Kit-Episode-Demo`. The video template's Root now compiles `video.project.json` (replaces `data/scenes.json`); existing video repos are unaffected until they update the submodule and Root.

## finance-charts-v1
- `AreaMark glow` (default false): blurred duplicate of the top edge under the outline, series colour, contrast-safe opacity. `<SparklineMark>`: thin-stroke `LineMark` + glowing `AreaMark`, for small-multiples/card scenes. `<Scrubber at tone?>`: playhead inside `<Chart>` — guide line, pulsing-halo dot, hero value label sized with `numberSize` (tabular figures). `scrubGeometry(layout, values, at)` is the pure geometry (fractional index, gaps skipped). All additive; existing line recipes unchanged by default.
- Migrating: none (additive).
## thumb-lab-v1
- `src/kit/brand/thumbLab.ts` + `ThumbLab.tsx`: 5 slot layouts, thumbnail lint (warn / `--strict`), gain/loss badge, 3-variant generator, series guard, formula library, face cutout outline; `npm run kit:thumb-lab`, CI job `thumb-lab` (168 px + grayscale previews). Additive.

## scene-budget-v1
- Layout lint scene budget (hero 1, secondary 3, rail/footer 1, effects 2, text blocks 6) as warnings by default, `--strict` / `strict: true` / `layout_strict` to fail; per-scene table + `::notice`. Existing limits unchanged.

## type-polish-v1
- `trackingFor`, opt-in `autoTracking` (scaleStyle hero/number/figure, NumberText, numberSize), `moneyFeatures` + opt-in `moneyCase` (no-op: shipped subsets lack `case`/`zero`), `Kit-Type-Demo`; font check now requires an exact loaded face per used weight and Inter 400 for `heroLight`. Nothing existing changes; no migration.

## type-weights-v1
- Inter 400 and 500 (latin + latin-ext, OFL) bundled and loaded by `useKitFonts`; width tables `inter-400.json` / `inter-500.json`, `INTER_400` / `INTER_500`, `metricsForWeight` covers 400..700. `theme.weights.light` (400) / `medium` (500) optional; `typeScale.heroLight` (400, tracking -0.04, tabular). Regular/bold output unchanged. **Migrating:** copy the new files in `public/kit/fonts` (scaffold step) so the font gate finds them.

## device-hero-v1

Adds `src/kit/device/` (DeviceFrame, LockScreen, WalletCard, NotificationBanner), scene type `device`, Kit-Device-Demo[-Vertical]. Additive; no migration needed. Video repos with an exhaustive `switch` over `scene.type` must handle `'device'`.

## audio-sync-v1
- `cues.json` (voiceover_sync_v2 / Whisper) support: `kit:cues-check` (sorted times, no negatives, unique ids, lines inside audio, status OK, land inside its line), `kit:cues-import` (writes `wordsFile` + `<wordsFile>.timed.json`), config key `cuesFile`; `vo_words.py` stays the fallback.
- `snapToBeat`, `eventFrame`, `wordsFromCues`, `beatGridFromCues` (timing); `eventCues` maps `scene`/`land` events to SFX with a 2-frame lead, per-kind gain and minimum spacing (audio).
- Kit-AudioSync-Demo (+Vertical) with a synthetic sample, QA suite `audiosync`.
- Migrating: none (additive). Optional: add `cuesFile` to video.config.json, export cues.json, run `npm run kit:cues-check && npm run kit:cues-import && npm run kit:vo-layout`. See docs/cues.md.

## v0.2.0 (release)
Everything below since v0.1.0, plus the one-command scene review. **Migrating:** checkout `v0.2.0`; read the notes of the sections below that you use. Breaking: see `kit-production-port-v1` and `export-quality-v1`; otherwise none.
- New: `npm run kit:review -- --comp <id> [--times 1,3,5] [--portrait] [--loudness]` writes `dist/review/<comp>/` with stills, a contact sheet and `review.md` merging contrast, safe-area, motion audit, layout lint (and loudness). `reusable-preview.yml` gets an opt-in `review` input (default false) that uploads that folder. Contact sheet needs ffmpeg.

## liquid-glass-v1
- `<Glass tier="liquid">`: opt-in glass tier for hero cards (light-angle specular rim, inner highlight and shadow, chroma-shifted edge refraction, pure `tintFor(theme, position)` adaptive tint). Existing tiers unchanged.
- Kit-Liquid-Demo, QA suite `liquid`, CI job `Glass perf` (`scripts/kit_glass_perf.mjs`): liquid 1.06x card per still, 1.44x for the glass part alone.
- Migrating: none (additive). New props `lightAngle`, `position`; new type `GlassTierProp`.

## Choreography (no tag; commits de6fcc8, 9c20b03)
- `motion/choreo.ts` presets, `springWithVelocity`/`retarget`, opt-in `choreo` on stat/ranking scenes; `data-kit-role` attributes and a max-simultaneous layout-lint rule.
- Migrating: none (opt-in).

## Typography (no tag; commits 2ee7bf8, ef3d9dc, 6775f0c)
- Type scale and `numberSize`, `useKitFonts` gate, font check CI (`scripts/kit_font_still.mjs`), docs/fonts.md; scaffold copies kit fonts into `public/kit/fonts`.
- Migrating: existing video repos should copy the kit fonts to `public/kit/fonts` (or re-run the scaffold step) so the font gate finds them; no API removals.

## export-quality-v1
- Seeded, banding-safe Finish dither, `render-presets.json` with `kit_render.mjs --preset <preview|final-1080|final-4k>` (also a `preset` input on the reusable render workflow), banding check script and CI job, final-4k threshold enforced, docs/export-quality.md.
- Migrating: **breaking for pixels only**: Finish output changes because the dither is now seeded, so regenerate any visual baselines. Reusable render accepts `preset`; new script `kit_banding_check.mjs`.

## Chart emphasis and claude-md (no tags; commits b73a61a, 521fb44, fc2a665)
- Charts: emphasis system, `DirectLabel`, `CompareMarker`; scene type `chartHeadline` with validation and title-safe layout; CLAUDE.md for the kit and the video template (scaffold asserts it).
- Migrating: none. Video repos get a CLAUDE.md from the scaffold; copy it by hand to existing repos.

## kit-production-port-v1 (same commit as reuse-v1)
- Production components (chapter card, countdown rail, source footer, disclaimer, lower third, platform end card), scenes and demo; brand-chime SFX family.
- Migrating: **breaking:** `kit/production` `safeRect` is now an inset; custom layouts that used it as a rectangle must be adjusted. Rail, footer and lower third are pinned with it.

## reuse-v1
- Reusable workflows (`reusable-preview`, `-render`, `-shorts`, `-qa`) for video repos, `kit:init`, `kit:new-video` scaffold (`templates/video`), data manifest (`kit:data-check`, `kit:data-manifest`), layout lint (`kit:layout-lint`), `KIT_TOKEN` for fetching kit data.
- Migrating: add the kit as a submodule (`git submodule add https://github.com/buildwith-manish/ios-motion-kit.git kit`), call the workflows with `secrets: inherit` and a fine-grained `KIT_TOKEN` (Contents: read) as in docs/ci-reuse.md. Breaking: none.

## pipeline-v1
- Eight-step video pipeline: `video.config.json` schema, VO layout/words/envelope/normalize, pace audit, TTS prep, figures, chapters, mix check, final normalize, contact sheet, scene stills, cue dump (docs/pipeline.md).
- Migrating: new npm scripts `kit:vo-layout`, `kit:vo-words`, `kit:vo-envelope`, `kit:vo-normalize`, `kit:pace-audit`, `kit:tts-prep`, `kit:config-check`, `kit:figures-check`, `kit:chapters`, `kit:chapters-check`, `kit:mix-check`, `kit:normalize`, `kit:contact-sheet`, `kit:scene-stills`, `kit:dump-cues`. Needs python3 (+ numpy) and ffmpeg. Breaking: none.

## sfx-system-v1
- SFX retuned to D major pentatonic, `valueToNoteIndex`/`pitchedCue`, analysis report (`kit:sfx-report`), determinism check in CI, regenerated WAVs.
- Migrating: SFX files change sound (regenerated), so re-check audio mixes. New script `kit:sfx-report` (python3). Breaking: none in the API.

## map-scenes-v1
- Map scene types `choropleth`, `regionHighlight`, `flyToCity`, `tileGrid` (11x8 US tile grid, DC), validation and region data helpers, data-only example video, map-scenes workflow.
- Migrating: none (additive scene types; baked map data comes from the data release, see data-v2).

## charts-v1
- `charts/`: scales, stacking, `Chart` frame, Line/Area/Bar/Point/Rule/Sector marks, waterfall, candlestick, slope, lollipop recipes, demos, QA matrix entries.
- Migrating: none (new module).

## format-v1
- `formatNumber` presets plus quarter/monthYear, wired into `NumberText`, dataviz and scenes; `kit-main-ci` workflow; format demo.
- Migrating: none. New scripts `kit:data-manifest`, `kit:audio`, `kit:shrink-previews`.

## data-v2 and data-v1 (data releases)
- Large generated files (baked map data, music loop) moved out of git into Release assets with a manifest and fetch script; v2 covers all baked map data; repo size guard (1 MB per file, JPG-only previews).
- Migrating: run `npm run kit:fetch-data` (needs network; `KIT_TOKEN` for a private kit) after checkout; `kit:contrast`, `kit:sizeguard`, `test:unit`, `test:visual` scripts exist from here. Breaking: generated data and music are no longer tracked in git.

## v0.1.0
- First tagged state: iOS-style tokens, glass, springs, text, dataviz, transitions, camera, audio, QA tooling, UI components, scene composition, map.

## scene-morph-v1
Additive. `kit/morph`: `sharedElement`, `MorphScene`, `resolveMorphLink`, `morphAt`; scene prop `morph` and `SceneSequence morphs` (both opt-in). Demo Kit-Morph-Demo. No migration needed.

## motion-blur-v1
- `blurFromVelocity` (motion), Kit-MotionBlur-Demo, `kit_blur_perf.mjs`. `motionBlur` on TransitionScene/CameraRig already existed (default off); additive, no migration.

## kinetic-type-v1
Additive. `text`: `LineMaskReveal` (wraps RevealText lines+mask), `NumberToWord`, `EmphasisScale`, pure `kineticMath.ts`. Demo Kit-Kinetic-Demo[-Vertical]. No migration needed.
## statemap-v1
- `StateHeat`, `stateMap` scene (additive, `tileGrid` untouched), helpers in `map/stateHeatLogic.ts`, demos Kit-StateMap-Demo[-Vertical]. No migration.

## studio-assets-v1
Additive. `kit/photos`: `PhotoLayer` (topic plate: scrim, blur 0-24, vignette, slow push), `ObjectStage` (cutout, elevation shadow, float, spring entrance), name registry from `assets.index.json`, synthetic placeholders. Scene props `plate` / `object` (opt-in, default off) and `SceneSequence photos="placeholder"`; project JSON names are checked by `kit:project-check` / `kit:style-check`. `npm run kit:fetch-assets` downloads Release `assets-v1` into gitignored `public/kit/assets/`; `kit:assets-check` verifies `assets-manifest.json`. Demo Kit-Photos-Demo[-Vertical]. Migrating: nothing, unless you want plates: run `node <kit>/scripts/kit_assets_fetch.mjs --dest-root .` in the video repo.
