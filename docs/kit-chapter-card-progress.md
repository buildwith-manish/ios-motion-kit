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

Progress: step 1 done. Steps 2 to 6 pending.
