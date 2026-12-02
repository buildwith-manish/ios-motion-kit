# kit ChapterCard review: progress

Scope: `src/kit/production/ChapterCard.tsx` and `logic.ts`, its demo compositions, one registration line, the stills workflow and this doc.
Rule for this work: nothing is called good, fixed or readable unless a still rendered in GitHub Actions has been looked at.

## Step 1. Inspect (code reading only, no rendering, no component change)

### What ChapterCard does today

- **Props**: `frame`, `start` (seconds), `theme`, `chapters: {title, sub?}[]`, `current` (1-based, throws `RangeError` outside 1..N), `duration` (seconds, default 2.5), `kicker` (default "Chapter").
- **Used by**: the `chapter` scene type in `SceneSequence` and the `Kit-Production-Demo` / `Kit-Production-Demo-Vertical` compositions (`ProductionDemo.tsx`), where it is scene `ch2` with 4 chapters, current 2, 3 s long.
- **Timing** (seconds from `start`, springs via `springAt` / `iosSpring`): ghost numeral 0.0 (scale 1.08 to 1.0), glow 0.1, kicker 0.2, strip line 0.2, nodes 0.15 + 0.1 x index, title 0.35, underline 0.6, subtitle 0.75, current node lit 0.75, fill line 0.3 (response 0.6), pulse ring starts 0.9 and repeats every 1.1 s. Exit: opacity and a -120u slide left from `duration - 0.4` (response 0.35).
- **Safe area**: one wrapper at `safeRect(theme, 'title')`; everything inside is positioned in percent of that box, except the strip, which uses pixel centres from `chapterNodeCenters(count, safe.width * 0.12, safe.width * 0.76)`.
- **Layout, top to bottom (percent of the safe box)**: ghost numeral 560u, 2% top, outline only, opacity 0.18; glow ellipse 12 to 60%; kicker "Chapter 02 of 08" at 33%; title at 39% (display, bold, centred, 92% wide, no fitting, no line clamp); underline at 60%; subtitle at 63% (body, secondary, 88% wide, no clamp); strip at 82% (nodes 52u, line 3u, labels under each node, width 0.9 x node step).
- **Many chapters**: node size, label type size and label content (the full chapter title) do not change with the count. Only the node step shrinks (76% of the safe width divided by N-1). The label box is 0.9 x step wide.
- **Pure function of frame**: yes (no hooks, no state). Colours come from `theme.colors`, type from `textStyle`, glass from `Glass`. Only the geometry constants (0.12, 0.76, 560, 52, percentages) are hard-coded.
- `chapters.mjs` / `chapters_check.mjs` (pipeline) do not touch the card: they read the layout for section ids `chapter<N>` to produce YouTube chapter lines and check length >= 10 s and first chapter at 0:00. They show chapter titles are free text, so long titles are a real input.

### Demo composition

- Only the 4-chapter / current-2 case inside `Kit-Production-Demo` exists. No composition shows the card alone, with 3, 5 or 8 chapters, long text, a real background, or first / last chapter. No still of the card has been rendered anywhere (`docs/previews` has none).

### Things to check in the stills (hypotheses from reading the code, NOT findings)

1. Title (up to two or more lines, display size) against the ghost numeral and against the underline at 60%.
2. Strip labels with 8 chapters: label box is about 0.9 x step; at vertical 1080 wide this is narrow for a full title at caption size.
3. Long title (60 characters) wrapping, and the subtitle (100 characters) wrapping into the strip at 82%.
4. Text contrast over a real map and chart background (the card has only a faint glow, no scrim).
5. The exit slide (-120u) and the outline numeral staying inside the safe area.
6. Hairlines (strip line 3u, ring 2u, underline 4u, node border 3u) at 4K.

### Cases to render (each landscape 1920x1080 and vertical 1080x1920, 30 fps, 2.5 s)

| id suffix | chapters | current | notes |
|---|---|---|---|
| `A-3` | 3 | 2 | plain demo background |
| `B-5` | 5 | 3 | plain |
| `C-8` | 8 | 5 | plain |
| `D-8Long` | 8 | 5 | title about 60 chars, subtitle about 100 chars |
| `E-Map` | 5 | 3 | over a baked map scene |
| `E-Chart` | 5 | 3 | over a chart scene |
| `F-First` | 8 | 1 | first chapter |
| `F-Last` | 8 | 8 | last chapter (current = total) |

Stills per case: 0.2 s (entering), 0.9 s (settled), 2.3 s (duration - 0.2, leaving). 4K (`--scale=2`) renders of the settled moment give strip crops for the hairline check and the seconds per frame report.

## Step 2. Demo compositions (done)

`src/kit/production/ChapterCardDemo.tsx`, rendered from the existing `KitProductionCompositions` (so no change to `AllCompositions.tsx` was needed: it already includes the production group). 16 compositions, ids `Kit-ChapterCard-<case>-<Landscape|Vertical>`, 2.5 s at 30 fps, card `start` 0, default `duration`:

- `A-3`, `B-5`, `C-8`: 3 / 5 / 8 chapters, current 2 / 3 / 5, `Atmosphere deep-ocean` behind.
- `D-8Long`: 8 chapters, every title 59 to 61 characters, every sub 96 characters, current 5.
- `E-Map`: 5 chapters, current 3, over the baked Colorado county map (`MapCanvas` + `RegionLayer`, same as `MapDemo`, needs `kit:fetch-data`).
- `E-Chart`: 5 chapters, current 3, over a real `ChartHeadlineScene` (bar chart, held at a settled moment, 5 s in).
- `F-First` (current 1) and `F-Last` (current 8) with 8 chapters.

The card is drawn straight over the background (not through `SceneSequence`), so the stills show the component, not scene transitions. The map and chart are at full strength under the card, which is the hardest contrast case, not how a finished video would normally sequence them.

## Step 3. Stills workflow (done, not yet run)

- `.github/workflows/kit-chapter-card-stills.yml` (`workflow_dispatch`, inputs `label` and `cases`), structure copied from `map-stills.yml` (checkout, node 20, `npm ci`, `kit:fetch-data`, ImageMagick, render, artifact upload) plus a commit step to main.
- `scripts/kit_chapter_card_stills.mjs` (the render script the workflow calls; added because the stills need a script, like `map_stills.mjs`).
- Stills per case and shape in `docs/previews/kit-chapter-card/<label>/`: 0.2 s (`enter`), 0.9 s (`settled`), 2.3 s (`leave`) at 1080p.
- Hairlines at 4K (`--scale=2`): lower half of the frame at native 4K pixels, at 0.9 s and at 1.4 s (`ring`, because the pulse ring only starts after 0.9 s and is not in the 0.9 s frame). Full 4K frames are not committed.
- `report.json`: seconds per frame at 1080p and 4K for every still, plus medians.
- Run it with label `before` now; after the fixes with label `after`, which also writes side-by-side images to `compare/`.
- Git note: a workflow can only be dispatched once its file is on main, and no branches are allowed, so steps 1 to 3 are pushed together before the first run (one push earlier than the "after steps 2, 4, 6" schedule). The workflow itself commits the stills to main, so local clones must `git pull --rebase` before the next push.
