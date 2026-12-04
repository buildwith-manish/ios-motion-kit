# reveal-stack

- [x] Read `CLAUDE.md`, `docs/repo-rules.md`, module READMEs, `src/kit/index.ts`.
- [x] Check `CountdownRail`, `WalletCard`, `rankRevealScene`, `MonogramTile`, and `SegmentBar`.
- [x] Add pure `RevealStack` geometry, timing, and variation helpers.
- [x] Add `RevealStack` and `RankCard` components in `src/kit/reveal/`.
- [x] Add opt-in `stack: true` to ranking and stat scenes without changing defaults.
- [x] Keep the ranking `CountdownRail` path working in stack mode.
- [x] Add demo compositions and register them in `Root.tsx`.
- [x] Add pure-function tests for depth geometry, timing, and vertical rails.
- [x] Update README tables, CI matrices, `CHANGELOG.md`, and the kit directory map.
- [x] Run focused unit/static checks: reveal/ranking tests pass (76 tests); token lint, contrast and iOS static checks pass.
- [ ] Push to main with `[qa]`, watch CI, and tag `reveal-stack-v1` after CI passes.

Final local results: 67 test files pass, 982 tests pass, 7 pipeline tests skip. Token lint, theme contrast, static iOS checks and `git diff --check` pass. `kit:sizeguard` still reports the pre-existing 5.6 MB tracked `docs/previews` total versus the 5 MB budget. Dependencies were installed in the workspace ancestor, not in the submodule; no Chromium, typecheck or render ran locally.

## Completion audit

The feature was already on `main` in `6031396`, followed by loader/schema/callout fixes. Reused the existing
`src/kit/reveal/` implementation; no duplicate module, composition, or parent-repo commit.

- [x] Inspect `CountdownRail`, `WalletCard`, `rankRevealScene`, module READMEs and kit exports before editing.
- [x] Correct reversed card paint order so new top cards sit above older cards.
- [x] Preserve each card's own entrance spring during rapid reveals; keep future cards transparent.
- [x] Advance stat stack index using scheduled seconds, including nonzero scene starts.
- [x] Validate direct state options and add the reveal folder to token/iOS source lint.
- [x] Extend geometry, timing, depth-limit, frame-rate, vertical-rail and scene regression tests.
- [x] Update the existing README export table and changelog section (one section for this task).
- [x] Final local unit and static validation (no typecheck, Chromium or rendering locally).
- [ ] Push the completed implementation to kit `main` with `[qa]`; watch CI after completion only.
- [ ] Annotate and push `reveal-stack-v1` after successful CI.
