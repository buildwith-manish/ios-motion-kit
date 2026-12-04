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
- [x] Run focused unit/static checks: `tests/kit/revealStack.test.ts` and `tests/kit/rankReveal.test.ts` pass (57 tests); token lint, contrast and iOS static checks pass.
- [ ] Push to main with `[qa]`, watch CI, and tag `reveal-stack-v1` after CI passes.

Local notes: `kit:sizeguard` is blocked by the pre-existing 5.6 MB tracked `docs/previews` total versus the 5 MB budget. The full local Vitest run also reports pre-existing `pngjs` loading failures and an episode required-field parity failure; no submodule install was made.
