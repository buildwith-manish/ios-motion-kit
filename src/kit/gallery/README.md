# gallery: consistency, authoring, release (visual-flex P8)

One place to see every look the kit can produce, and two checks that keep every video on the same iOS discipline.

## Kit-Gallery

`Kit-Gallery`, `Kit-Gallery-Vertical`, `Kit-Gallery-Square` (entry `src/kit/gallery/entry.tsx`). One still per cell, 1.5 s each, in this order:

| axis | cells | what changes |
|---|---|---|
| pack | every style pack | the pack (own appearance); skin, chart, layout stay at the baseline |
| skin | every chart skin | the skin on `systemDark`, bar chart |
| chart | line, area, bar, stacked, sector, waterfall | the chart type on `systemDark`, default skin |
| layout | every layout name | a `stat` scene in that layout on `systemDark` |

This is a one-factor sweep, not the full product: the axes are independent, so a product would be thousands of stills that show nothing new. The cell list is pure and tested (`matrix.ts`: `galleryCells`, `galleryTimes`); add a pack, skin or layout to its registry and it appears here.

Contact sheet: `npm run kit:gallery` (add `-- --portrait` for the vertical one) runs the existing `kit:review` with one time per cell and writes `dist/review/Kit-Gallery[-Vertical]/contact-sheet.png` plus the merged QA report. CI uploads it as artifact `gallery-contact-sheet` (job `Kit-Gallery contact sheet`, `[qa]`). The gallery is also a QA suite (`gallery`): contrast, safe area and motion audit run on every cell in all three formats.

## kit:style-check

```
npm run kit:style-check -- [--project video.project.json ...] [--strict]
```

Reads project files and prints `FAIL|WARN file: path: message`.

- Errors (exit 1): unknown `look`, `skin`, `layout`, `textStyle` or `typeSystem`. The message lists every valid value (from the registry).
- Warnings: more than one pack in a video, more than 2 skins, hard-coded colours (`#hex`, `rgb()`, `hsl()`) anywhere in the file, including a `look` override. `--strict` fails on warnings.

## kit:ios-check

```
npm run kit:ios-check -- [--static-only] [--project file ...] [--comp ids] [--out out/ios-check]
```

| rule | how it is checked |
|---|---|
| fonts | source: only Inter / Inter Display / Nunito, no serif or mono; DOM: font family of every text element in every gallery cell |
| weights | source and DOM: 400-700 only (no ExtraBold) |
| tabular | DOM: every number-like text uses tabular figures |
| hairline | DOM: no CSS border thicker than 3 px at 1080 (scaled); source: no `borderWidth` of 3+ |
| radius | source: card radii come from `theme.radius` (no bare numbers), so cards keep the kit's continuous corners through `Glass` |
| easing | source: no linear easing (`Easing.linear`, `linear` transitions) in new files |
| effects | source: no glow or confetti; DOM: no zero-offset chromatic shadow |
| apple | source and `public/` names: no SF Pro, SF Symbols, Apple logos |
| accent | project files: a scene sets at most one accent; DOM: coloured text is a tint of the accent hue or of the gain/loss colours (hue within 25 degrees) |

Source rules scan the files created by the visual-flex task (the token-lint list) and this folder. The DOM audit renders every gallery cell and prints a per-scene pass/fail table (also written to `$GITHUB_STEP_SUMMARY` and `out/ios-check/ios-check.md`). `--static-only` skips the browser (runs in the fast CI job). Exit 1 on any finding.

A line with `lint-allow` is skipped by the source rules (same marker as the token lint).

## Pure modules

`matrix.ts`, `styleCheck.ts`, `iosRules.ts` (exported through `pure.ts`, no React). Tests: `tests/kit/gallery.test.ts`.
