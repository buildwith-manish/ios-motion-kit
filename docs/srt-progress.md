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

## Steps 2 to 6: what was done

2. `scripts/srt_lib.mjs`: pure functions (`cuesToSrt`, `cuesToVtt`, `wordsToCues`, `layoutCues`, `validateSubtitles`, `compareCaptionText`, `compareCueStarts`, `formatSrtTime`). Defaults 42 chars, 2 lines, 1.0 s min, 6 s max.
3. `scripts/export_srt.mjs`: the CLI (`--config --input --out --offset --vtt --duration --if-present`). Exit 1 on a missing, empty or invalid input and on a cue with end <= start; exit 2 on bad usage.
4. Validation after writing (file read back from disk), the summary, the 20 characters per second warning, the word-for-word text check and the cue-start check. Exit 1 on errors.
5. Template: `srt.config.json`, `.github/workflows/srt.yml`, `render.yml` (job `srt`, `render` needs it), scaffold scripts `export:srt` and `render`, `kit_init.mjs` copies `srt.yml` and `srt.config.json` and prints a hint when it keeps an old `render.yml`.
6. Docs: README, `docs/ci-reuse.md` ("SRT subtitles"), `templates/video/README.md`, `templates/video/CLAUDE.md`; this file.

Choices worth knowing:
- The SRT export is a job in the video repo's own `render.yml` (not inside `reusable-render.yml`), so it needs no change to the reusable workflows. It runs the script of the `kit/` submodule.
- `--if-present` (used by the hooks) skips only when NO caption source exists. A fresh scaffold has no `cues.json`, and without this its first render would fail.
- The SRT artifact upload is `continue-on-error`. Reason: a different task brief for this kit says the Actions artifact storage quota was exhausted; a failed upload must not stop a render. If you want a failed upload to fail the run, remove that line from `srt.yml`.
- A cue's text check also compares start times with the word starts, because equal text alone does not show equal timing.
- Bug found and fixed while testing: the script did nothing (exit 0, no output) when `kit/` was reached through a symlink; the main-guard now uses `realpathSync`. A test covers it.
- A YAML mistake in `srt.yml` (a `: ` inside an unquoted `run:` line) was found by parsing the file with PyYAML and fixed before the commit.

## Built and checked

All of this ran in a sandbox (Node 20, no Chromium, no GitHub Actions):

- `tests/kit/srtLib.test.ts` (36 tests, pass): timecode format (comma, zero padded, rounding), numbering from 1, trailing newline, 42 x 2 limits, balanced line breaks at word boundaries, numbers and currency amounts never split (including `$ 43`, `43.8 billion`, `3.5 %` glued), 1 s minimum extension, 6 s maximum split, no overlap, merge of short neighbours, offset, end <= start throws, WebVTT, every validator error and warning, text comparison, cue-start comparison, and 8 generated word sets of 260 words (valid file, text equal word for word).
- `tests/kit/srtExport.test.ts` (19 tests, pass): the CLI run as a process: output path, `--out --offset --vtt`, `srt.config.json` and "no config", `enabled: false`, `video.config.json` paths, missing / empty / invalid input, `--if-present`, end before start, unsorted words, usage errors, the summary line, video-length error, warnings that do not fail, a changed word in `vo-words.timed.json` giving exit 1 with the first differing word, `compareWith`.
- `tests/kit/srtScaffold.test.ts` (8 tests, pass): real runs of `new-video.mjs` and `kit_init.mjs` in temp folders: the new files appear, `package.json` scripts, `render.yml` has the `srt` job and `needs: srt`, a second run keeps every file including an edited `srt.config.json`, `kit_init` keeps an old `render.yml` and prints the hint, `npm run export:srt` works in a scaffold.
- The CLI on the kit's own sample `src/kit/project/sample/scripts/cues.json`: exit 0, 3 cues, text and starts equal. That file says of itself "synthetic sample timings (no real voiceover)", so this is a smoke test, not a check on real data.
- `srt.yml` and `render.yml` parse as YAML (PyYAML). That is syntax only.
- `npm run kit:sizeguard`: PASS. Full `vitest run`: 815 pass, 1 fail: `tests/kit/episode.test.ts > knows every required scene field`. It fails the same way on the commit before this work (64160ae), so it is not caused by this change; I did not touch it.

## Not verified

- **No GitHub Actions run of any of this.** Never run: `srt.yml`, the `uses: ./.github/workflows/srt.yml` call from `render.yml` with `secrets: inherit` and the declared `KIT_TOKEN` secret, `needs: srt` blocking the render, the `hashFiles` condition, the artifact upload, a real `new-video` repo going through CI. A first run in a throwaway video repo is needed.
- **Real data.** The text check and the cue-start check have not run on a real Whisper `cues.json` or a real `vo-words.timed.json` from a published video, only on generated and sample data. So I do not claim that the subtitles of any real video match its captions. Run `node kit/scripts/export_srt.mjs` on a real repo and read the summary.
- **Which file the video burns in.** The default template composition has no `<Caption>`; each video repo passes its own words to it. The export compares the SRT with `cues.json` and `vo-words.timed.json`. If a composition builds its words from something else, the check does not see it unless `compareWith` names that file.
- **Timeline.** I assumed that word times in `cues.json` are seconds from the start of the audio and that the video starts the voice at 0 s plus `offsetSeconds`. `docs/cues.md` lists "words[].start and lines[].start share one timeline" as still to be confirmed against a real export, and I did not check how `vo_layout.py` intro, chapter cards and onset shift the picture against the audio. If a repo has an intro, set `offsetSeconds` and compare a few cues against the rendered video by eye or ear.
- **The `audio.duration + offset` video length** is a lower bound for the real video length (an end screen makes the video longer); it catches a cue that ends after the audio, not one that ends after the picture. Pass `--duration` for the exact length.
- **Kit tag.** No tag was created or moved. `reuse-v1` does not contain the SRT export. See the tag note in `docs/ci-reuse.md`.
- `npm run typecheck` (tsc) was not run, per the repo rule not to run it locally; the new tests and scripts were only run through Vitest. The new `.mjs` files are plain JavaScript, the test files follow the existing `@ts-expect-error` import pattern.
- Not run: Windows paths, Node 18, files with CRLF line endings in `cues.json` (JSON is unaffected), right-to-left or CJK text (line length counts code points, not display width).
- SRT players: I did not open the files in a player or upload one to YouTube.

