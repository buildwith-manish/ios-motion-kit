# SRT subtitle export: progress

Task: every new video repo (`node scripts/new-video.mjs`) gets an SRT export that runs BEFORE the render and is built from the same
caption words the video burns in. Existing video repos pick it up with `node scripts/kit_init.mjs` after a kit tag bump.
Work is on `main`, one commit per step, prefix `srt:`.

## Step 1: inspection (what is in the repo today)

### Where caption text and word timings live

| Item | Finding |
|---|---|
| Burned-in captions | `src/kit/text/Caption.tsx`. Prop `timings?: readonly TimedWord[]` (`TimedWord` = `{text, start, end}`, **seconds**), or one fixed `text` with `start`/`end`. With `timings` it calls `paginateCaptions` (`captionPages.ts`): new page on a gap over 0.7 s, after a sentence end once a page has 4+ words, over 4 s, or when the words no longer fit 2 lines at the measured width. The words are never changed, only grouped; the on-screen text of a caption is `words.map(w => w.text).join(' ')`. |
| Where the words come from | The kit does not hard-wire a file. The video repo's own code passes `timings`. The documented route (docs/cues.md, `src/kit/timing/cuesJson.ts`) is `wordsFromCues(cuesJson)` = `cues.words.map(w => ({text: w.w, start: w.start, end: w.end}))`. |
| Primary source (used by the export) | `config.cuesFile` (default `scripts/cues.json`, voiceover_sync_v2 / Whisper). Fields: `words[].w` (text), `words[].start`, `words[].end` (seconds, audio timeline), optional `words[].line`; `audio.duration` (seconds) when present. Schema: `scripts/pipeline/cues.schema.json`; checks in `cues_lib.mjs` (`checkCues`). |
| Derived copy | `kit:cues-import` (`cues_import.mjs`, `importCues`) writes `<wordsFile>.timed.json` = `{words: [{text, start, end}], events, beats}` (default `scripts/vo-words.timed.json`), same words, times rounded to ms. This is the exact shape `Caption` takes. Used as the fallback source and as the cross-check. |
| NOT used | `config.wordsFile` itself (`scripts/vo-words.json`, `{line id: [[word, seconds from line start]]}`, written by `vo_words.py` with pocketsphinx or by `cues_import`). It has no word end times and the pocketsphinx words can be misheard, so it is not a caption text source. `vo_layout.py` writes `src/audio/vo-layout.json` (shot starts, `speechStart`); it carries no caption text. `chapters.mjs` only writes YouTube chapter titles. `scripts/lines.csv` (script text) is not timed. |
| Config files read | `video.config.json` keys `cuesFile`, `wordsFile` (defaults from `scripts/pipeline/config.defaults.json`). The export reads only those two keys and does not import the pipeline `lib.mjs`. |

Consequence: the export reads `cues.json` words and, when present, compares them with `vo-words.timed.json` words. A repo that feeds
`Caption` from a different file can name it with `compareWith` in `srt.config.json`.
The default template composition (`templates/video/src/Root.tsx`, `SceneSequence`) does not render `<Caption>` at all, so there is no
single in-repo composition to read the burned-in words from; this is the honest limit of the "same words as the video" claim (see Not verified).

### How a video repo is created and updated

- `scripts/new-video.mjs <dir> --name <n>`: copies **every file** under `templates/video/` (walk; `__NAME__`, `__SLUG__`, `__COMP__`, `__KIT_TAG__`,
  `__KIT_URL__`, `My-Video` are substituted), skipping files that already exist (`kept`), then copies the kit fonts and writes `package.json`.
  Its `scripts` are `dev`, `typecheck`, `still`, `render` (`remotion render src/index.ts <comp> out/video.mp4`) plus the `kit:*` pipeline scripts
  rewritten to `kit/scripts/...`. So a new file in `templates/video/` reaches new repos with no change to the script; the `package.json` script
  list is built in the script and needs an edit.
- `scripts/kit_init.mjs <dir>`: copies only template paths that start with `.github` plus `data.manifest.json` (existing files are `kept`),
  writes `.gitmodules`, prints the private-kit setup steps. Because it keeps existing files, an old `render.yml` in a video repo is NOT replaced.
- No tests for either script exist today (`grep` in `tests/` finds none).

### Where the render step is

- CI: `templates/video/.github/workflows/render.yml` is a thin caller of `.github/workflows/reusable-render.yml@__KIT_TAG__` (plan, matrix of
  video-only pieces, audio job, concat + loudnorm, uploads artifact `video` -> `out/video.mp4`). The caller can only add jobs before or after `uses:`.
- Local: `npm run render` in the scaffold = `remotion render src/index.ts <comp> out/video.mp4`.
- `scripts/kit_render.mjs` (kit-internal profile renderer) and `kit_release_check.mjs` (publish gate) are not changed.

### Plan: files added or changed

Added (kit):
- `scripts/srt_lib.mjs` (pure functions), `scripts/export_srt.mjs` (CLI)
- `tests/kit/srtLib.test.ts`, `tests/kit/srtExport.test.ts`, `tests/kit/srtScaffold.test.ts`
- `docs/srt-progress.md` (this file)

Added (template, reaches new repos through new-video and kit_init):
- `templates/video/srt.config.json`
- `templates/video/.github/workflows/srt.yml` (workflow_dispatch + workflow_call: checkout with `KIT_TOKEN`, run the export, upload the SRT as an artifact)

Changed:
- `templates/video/.github/workflows/render.yml`: new job `srt` (calls `./.github/workflows/srt.yml`), `render` gets `needs: srt`
- `scripts/new-video.mjs`: `export:srt` script, `render` script runs the export first
- `scripts/kit_init.mjs`: also copies `srt.config.json`; prints a hint when an existing `render.yml` does not call `srt.yml`
- `README.md`, `docs/ci-reuse.md`, `templates/video/README.md`: usage

Not changed: any composition, component or animation; `src/kit/**`; `reusable-*.yml`; `kit_render.mjs`; `kit_release_check.mjs`; the pipeline scripts.

### Decisions to confirm later

- A repo with no caption source yet (a fresh scaffold has no `cues.json`) must still render. The hooks pass `--if-present`: a missing source skips the
  export with a notice (exit 0). A source that exists but is empty or invalid always fails (exit 1). Without `--if-present` a missing input is exit 1, as specified.
