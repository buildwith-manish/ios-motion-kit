# styles

iOS-faithful style packs (palette dark + light, glass tier, motion personality, density). Full API: [docs/style-pack-api.md](../../../docs/style-pack-api.md).

| File | What |
|---|---|
| `palettes.ts` | iOS system colours and glass recipe colours (the only file with raw hex) |
| `packs.ts` | `STYLE_PACKS`, `STYLE_PACK_NAMES`, `getStylePack` (15 packs) |
| `build.ts` | `themeFromPack`, `validateLook`, `validateOverrides`, `resolvePackLook`, `packTheme`, `contrastFailures` |
| `motion.ts` / `density.ts` | personality scaling (`motionFor`) and text limits (`DENSITY`, `checkPropsDensity`) |
| `api.ts` | `styleOf`, `deltaColor`, `deltaFill`, `gainLossMark`, `densityOf` |
| `StyleDemo.tsx`, `entry.tsx` | Kit-Style-Demo[-Vertical] (six packs, same layout) |
