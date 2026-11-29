# channelpack
- [x] start check: kit-main-ci green on a0e0f88, typography-v1 tagged
- [x] src/kit/brand: channelPack.ts (validator, channelTheme), Thumbnail.tsx (+ChannelLockup), entry.tsx, sample.thumb.json
- [x] scripts/kit_thumb.mjs + npm kit:thumb (renders dark+light, contrast + layout lint)
- [x] tests/kit/channelPack.test.ts (11 pass)
- [x] CI: suite `brand` (main + pr), job `thumb`; CLAUDE.md + CHANGELOG lines
- [x] 3 fix rounds used (tsc Props type; badge colour via annotations). thumb job green.
- [ ] BLOCKED: QA (brand) step kit_motion_audit.mjs exits 2 on 1-frame comps (needs >=2 frames). Next: give Kit-Thumb-Demo 2+ frames or skip motion audit for suite brand, push [qa], then tag channelpack-v1.
