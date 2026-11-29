# brand-tiles

- [x] Confirmed kit-main-ci green on main; scene-depth-v1 already tagged.
- [x] `MonogramTile`/`StateBadge` (src/kit/ui/BrandTiles.tsx): glass tile, 1-3 letters, fill tone by stable hash
      of `id` from theme accent/semantic palette, optional corner rank badge, sm/md/lg. Foreground chosen by
      actual contrast ratio (onAccent vs text.primary), ensureContrast-nudged as a safety net; never hard-coded.
- [x] `docs/assets.md` (monogram-first policy + third-party logo log), CLAUDE.md line, README rows.
- [x] Pure helpers (`hashId`, `paletteIndex`, `tileTone`, `tileForeground`) + 6 unit tests, all passing
      (determinism, index range, contrast passes every theme x tone at the 36px label floor).
- [x] Kit-Tiles-Demo (landscape30) + Kit-Tiles-Demo-Vertical (1080x1920), own entry (tilesEntry.tsx), CI matrix
      rows in kit-main-ci.yml and kit-pr.yml.
- [ ] Push with [qa], poll CI, tag brand-tiles-v1.
