# Thumbnail lab

`src/kit/brand/thumbLab.ts` (pure) + `ThumbLab.tsx` (render). One project file drives every thumbnail: `{channelPack, thumbs: [ThumbSpec...], recent?: [ThumbSpec...]}` (see `sample.thumblab.json`). `npm run kit:thumb-lab -- --project <file> [--strict] [--no-render]`.

- **Layouts** (named slots, 1280x720, bottom-right duration badge zone kept clear): `faceNumber` (face, number, headline, badge), `beforeAfter` (before, after, captions, badge), `versus` (left, vs, right), `question` (headline, hint, face), `timelineStrip` (headline, strip, ticks).
- **Lint** (`lintThumb`): at most 4 words and 3 focal elements, text size after downscaling to 168 px wide (min 9 px), contrast 4.5:1, face height at 168 px (min 30), badge zone. Warn by default; `--strict` or `{strict: true}` makes them errors.
- **Review previews** in the CI artifact `thumb-lab`: `<id>.png`, `<id>-168.png`, `<id>-168-gray.png` (squint test).
- **Gain/loss badge** `gainLoss(value, unit)` + `GainLossBadge`: arrow (SVG) + sign (+ / −) + number, so meaning never depends on colour.
- **Variants** `makeVariants(spec)`: a = base, b = `variants.headlines[0]`, c = another face crop (+ `variants.accents[0]`), for YouTube Test & Compare. **Series guard** `seriesGuard(recent)`: warns when two of the last 3 score >= 0.7 (layout 0.4, accent 0.3, face crop 0.3).
- **Formulas** `formulas.json` (`[N]` number, `[X]` noun, niches finance / data). THEY LIED, EXPOSED, SECRET TRICK, IT'S OVER and BREAKING are flagged `risky` and excluded unless `formulasFor(lib, niche, {includeRisky: true})`. Every entry passes the 4-word lint when filled.
- **Face cutout** `FaceCutout`: an existing transparent PNG (licensed, row in `docs/assets.md`) with a crisp hairline outline (`outlineFilter`); no background removal. Without `src` a drawn placeholder is used.
