# visual-flex GB (P4 layouts, P5 motion)

- [x] P4 layouts (tag visual-flex-layouts-v1; commit c0f9536)
- [x] P5 motion (tag visual-flex-motion-v1; commit 258abbb)

## State / open items
- Gate passed: tag visual-flex-styles-v1 present.
- P4: tsc clean, 418 unit tests pass, token lint ok, CI run 46278716394 all jobs green incl. QA (layouts) and Visual regression, except `QA (chart-skins)` (motion audit on Kit-ChartSkins-Demo). That job already failed on 0bcb388 and 2929ac0 before this push, so it belongs to the skins group; not touched.
- Local note: gh CLI is not installed here; CI is read via the REST API (job logs are on a blocked blob host, step names and annotations are readable).
- P5: tsc clean, 463 unit tests pass (44 new in tests/kit/motionPack.test.ts), token lint ok, CI run 46289192816 (kit-main-ci) all jobs green incl. QA (motion), QA (motion-number), Visual regression (baselines unchanged), QA (chart-skins).
- P5 scope: 4 new transitions (fadeThroughColor, cardFlip, numberMorph, slideParallax), personality default transition, calm tier, camera moves slowPush / parallaxDrift / rackFocus (scene `cameraMove`, JSON `camera`), registry in registries/motion.ts, demos Kit-Motion-Demo[-Vertical] + Kit-Motion-Number[-Vertical], fragment docs/changelog-fragments/vf-motion.md.
- Open items: P4 + P5 changelog fragments for group GD (vf-layouts.md if present, vf-motion.md). CLAUDE.md directory map line for `transitions`/`camera` not edited (instruction: do not edit CLAUDE.md); GD can add: new demo entry src/kit/transitions/motionEntry.tsx.
- Local note: git push needed the repo attached via add_repo (proxy); gh works for CI reads with REST only.
