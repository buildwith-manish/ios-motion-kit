# Assets

Policy for anything on screen that isn't drawn from pure code + theme tokens (fonts are covered separately in `docs/fonts.md`).

## Rules

- Default to **monograms and the kit's own graphics**: `MonogramTile`/`StateBadge` (`src/kit/ui/BrandTiles.tsx`) draw a
  city, state or company as 1-3 letters on a theme-coloured glass tile — no logo file, no trademark risk, and it
  restyles with the theme like everything else in the kit.
- **Third-party logos, marks or icons are not allowed** unless: (1) a licensed file is committed to the repo (not
  fetched at render time), and (2) a row is added below naming the file, its license, and the source, in the same
  style as `docs/fonts.md`'s font table. No row, no logo — `scripts/kit_contrast_tokens.mjs` and friends don't check
  this, so it's an honour rule enforced at review.
- Stock photos, screenshots of real apps/UIs, and real people's photos/likenesses follow the same rule: licensed
  file + row below, or don't use them.
- Decorative art generated from code (gradients, SVG shapes, `src/kit/icons`) needs no row; it isn't third-party.

## Third-party asset log

| Asset | File | License | Source |
|---|---|---|---|
| _(none yet)_ | | | |
