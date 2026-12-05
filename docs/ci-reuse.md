# Reusing the kit's CI from a video repo

The kit (private repo `buildwith-manish/ios-motion-kit`) ships four reusable workflows. A video repo adds the kit as a submodule
(`kit/`) and calls them. `node scripts/new-video.mjs <dir> --name <name>` scaffolds a whole video repo (callers, package.json, demo composition, README; it prints the `git submodule add` command and the three private-kit setup steps); `node scripts/kit_init.mjs <dir>` writes only the CI files (the four callers below, `srt.yml`, `data.manifest.json`, `srt.config.json`; existing files are kept) and
prints the setup steps.

| workflow | does | main inputs |
|---|---|---|
| `reusable-preview.yml` | low-res MP4 + contact sheet + QA report artifacts, optional GitHub Pages | `comps`, `scale`, `fps`, `publish_pages` |
| `reusable-render.yml` | final render in pieces + soundtrack + concat + loudnorm (-14 LUFS, -1.5 dBTP) | `comp`, `quality` (1080p/4K), `chunk_frames`, `force_rerender`, `resume_from_run`, `data_tags` (kit:fetch-data tags), `preset` (see below) |
| `reusable-shorts.yml` | matrix of vertical compositions, h264 crf 16 / slow / aac 320k | `comps` (JSON array), `quality` |
| `reusable-qa.yml` | contrast, safe area, motion, layout lint, loudness gate; fails on violations | `comps`, `times`, `layout_fail`, `loudness_comp` |

All take `entry` (default `src/index.ts`) and `kit_dir` (default `kit`), and require the secret `KIT_TOKEN`.
Render presets (`render-presets.json`, also `node scripts/kit_render.mjs --preset <name>`): `preview` (scale 0.5, crf 28, veryfast, aac 160k), `final-1080` (crf 16, slow, aac 320k), `final-4k` (scale 2, crf 17, slow, aac 320k). `reusable-render.yml` input `preset` (default empty = unchanged: crf 16, x264 `fast`, aac 320k, scale from `quality`); a preset overrides `quality`. Pair with `<Finish dither="banding-safe" frame={frame}>` for dark gradients (docs/export-quality.md).
Pieces are cached per source hash (`force_rerender: true` skips the cache; `resume_from_run` reuses artifacts of an earlier run).

## Caller example (`.github/workflows/qa.yml` in the video repo)

```yaml
name: QA gate
on: { push: { branches: [main] } }
jobs:
  qa:
    permissions: { contents: read, actions: read }
    uses: buildwith-manish/ios-motion-kit/.github/workflows/reusable-qa.yml@reuse-v1
    with:
      comps: 'My-Video'
      entry: src/index.ts
      times: '2,6,10'
      loudness_comp: 'My-Video'
    secrets: inherit
```

The preview caller job must grant `pages: write` and `id-token: write` (GitHub validates the nested Pages job even when `publish_pages` is false; otherwise the run ends in `startup_failure`).

Pin `@<tag>` (not `@main`) so a kit change never breaks a render in progress. Add the kit as a submodule over https:
`git submodule add https://github.com/buildwith-manish/ios-motion-kit.git kit`.
The callers' package.json should depend on the same Remotion version as the kit; the kit's scripts are run from `kit/scripts`.

## Private kit setup

The kit repo is private, so three things must be set once. Nothing works until all three are in place.

1. **Access setting** (kit repo): Settings -> Actions -> General -> Access -> "Accessible from repositories owned by the user"
   (or the organization option). Without it, video repos cannot call the kit's workflows.
2. **Fine-grained token**: github.com -> Settings -> Developer settings -> Personal access tokens -> Fine-grained tokens ->
   Generate. Repository access: *Only select repositories* -> `ios-motion-kit`. Permissions: **Contents: Read-only** (nothing else).
   Set an expiry and note the date.
3. **Secret** (each video repo, or once at user/org level): Settings -> Secrets and variables -> Actions -> `KIT_TOKEN` = the token.
   Callers pass it on with `secrets: inherit`. Every reusable workflow checks out with `submodules: recursive` and
   `token: ${{ secrets.KIT_TOKEN }}`; `npm run kit:fetch-data` also reads `KIT_TOKEN` (or `GH_TOKEN` / `GITHUB_TOKEN`) when the data release is private.

What you see when a step is missing (wording can differ slightly between GitHub versions):

| missing / wrong | symptom |
|---|---|
| Access setting off | the run fails at once: `Invalid workflow file ... error parsing called workflow ... workflow was not found` (or `not accessible by repository`) |
| `KIT_TOKEN` secret not set / not passed | `Invalid workflow file ... Secret KIT_TOKEN is required, but not provided while calling.` (forgot `secrets: inherit`: the same message) |
| token cannot read the kit repo (wrong repo, no Contents: read, expired) | the checkout step fails: `fatal: repository 'https://github.com/buildwith-manish/ios-motion-kit.git/' not found`, `Bad credentials` or HTTP 403 |
| token fine but the submodule URL is `git@github.com:...` | `Permission denied (publickey)` while updating the submodule: use the https URL |
| `kit:fetch-data` without a token on a private kit | `HTTP 404 (private kit repo? set KIT_TOKEN)`; with an invalid token: `HTTP 401/404 reading release ...` |
| QA / preview step exits 2 at once with `Could not resolve ".../src/kit/qa/index.ts"` or `Module not found: ios-motion-kit` | an older kit looked for `src/kit` in the working directory and bundled without the `ios-motion-kit` alias, so it only worked inside the kit itself. Fixed in `scripts/kit_qa_common.mjs` (`KIT_ROOT`, `kitWebpackOverride`: kit root found from the script, alias added, react / react-dom / remotion pinned to the video repo's copy). Bump the `kit/` submodule to a kit commit that has it |

## Self-test

`kit-main-ci.yml` calls each reusable workflow against the kit's own demo compositions (`kit_dir: '.'`, `KIT_TOKEN` = the run's `GITHUB_TOKEN`)
when the commit message contains `[qa]` or on manual dispatch.

## Data manifest

`data.manifest.json` lists every dataset (id, file, sourceName, url, retrievedDate, dataYear, units, geography, notes, license, sha256).
`npm run kit:data-check [-- --stale-days 365 --write-hashes]` fails on missing fields or a hash mismatch and warns when stale.
In scenes: `sourceLine(['cpi'], manifest)` -> `Source: BLS CPI, 2025, medians`; `assertSumsTo(values, total)`, `assertAllRegionsPresent(byState)`.

## SRT subtitles

Every video repo made with `scripts/new-video.mjs` gets an SRT export that runs **before** the render. It reads the caption words the video burns in
(the `{text, start, end}` words that `<Caption timings>` takes), so the subtitles cannot differ from the on-screen captions. It is standalone: Node built-ins
plus `scripts/srt_lib.mjs`, nothing from `src/kit`, and it changes no composition, component or animation.

```bash
node kit/scripts/export_srt.mjs [--config srt.config.json] [--input <file>] [--out out/video.srt] [--offset 2.5] [--vtt] [--duration 183.4] [--if-present]
```

- **Source** (first that exists): `--input` / `"input"`, then `cuesFile` of `video.config.json` (default `scripts/cues.json`, the Whisper export), then
  `<wordsFile>.timed.json` (default `scripts/vo-words.timed.json`, written by `kit:cues-import`). Both carry the same words. Times are seconds.
- **Output**: `out/<name>.srt` (name `video`, next to `out/video.mp4`), plus `out/<name>.vtt` with `--vtt`. `--if-present`: no source found, skip with a notice (exit 0);
  a source that exists but is empty or invalid still fails.
- **Settings** (`srt.config.json`, every key optional; no file = defaults): `enabled` (true), `maxChars` (42 per line), `maxLines` (2), `minCue` (1.0 s), `maxCue` (6 s),
  `offsetSeconds` (0; set it to the length of an intro before the voice), `vtt` (false). Also `name`, `input`, `out`, `duration`, `compareWith`. Command line beats the file.
- **Cue rules**: line breaks only at word boundaries; a number or currency amount (`$43.8K`, `12,400`, `3.5%`) is never split; cues never overlap; short cues are
  extended into the silence after them (or merged with a close neighbour); long ones are split; timecodes `HH:MM:SS,mmm`; numbered from 1; UTF-8, trailing newline.
- **Validation** (the file is read back from disk; exit 1 on any error, warnings do not fail): numbering continuous, times increasing, no overlap, no empty cue, every line within
  `maxChars`, at most `maxLines` lines, last cue ends within the video length (`--duration`, else `audio.duration + offset` of cues.json, else not checked: warning).
  Warning above 20 characters per second. Summary: cue count, shortest and longest cue, maximum characters per second.
- **Text check**: the SRT text must equal the caption words word for word (line breaks ignored), and each cue must start when its first word starts (offset added). It is compared with
  the file it was built from and with the other known source (`cues.json` vs `vo-words.timed.json`). A difference means the voiceover or script changed after the captions were made:
  re-export, run `kit:cues-import`, export again. If the composition reads its words from another file, name it: `"compareWith": ["src/captions.json"]` (`false` turns the cross-check off).
  The tool cannot see which file your composition passes to `<Caption>`; `compareWith` is how you tell it.

**CI.** `render.yml` has a job `srt` (calls `.github/workflows/srt.yml`: checkout with `KIT_TOKEN`, export, validate, upload artifact `subtitles` next to the `video` artifact) and
`render` has `needs: srt`, so a failed validation stops the render. The upload is `continue-on-error` (a few KB; a full artifact quota must not block a render). `srt.yml` can also be run by hand
(workflow_dispatch). It runs the script of the **`kit/` submodule** (not the `@tag` of the reusable workflows) and stops with a clear message when the submodule is too old.
**Local:** `npm run export:srt`; `npm run render` runs the export first.

**An existing video repo picks it up** (needs a kit tag that contains `scripts/export_srt.mjs`, see below):
1. Move the submodule and the workflow pins to the new tag: `git -C kit fetch --tags && git -C kit checkout <new-tag> && git add kit`, and change `@reuse-v1` to `@<new-tag>` in `.github/workflows/*.yml`.
2. Run `node kit/scripts/kit_init.mjs . --tag <new-tag>`. It creates `.github/workflows/srt.yml` and `srt.config.json` and **keeps** every file that already exists, so an old `render.yml` stays as it is;
   the command prints the job to add (above `render:`) and the line `needs: srt` for the render job.
3. Add `"export:srt": "node kit/scripts/export_srt.mjs"` to `package.json` and put `node kit/scripts/export_srt.mjs --if-present &&` in front of your local render command.
4. Make sure the caption source exists (`scripts/cues.json` or `scripts/vo-words.timed.json`), then run `npm run export:srt` once.

**Kit tag (a maintainer step, not done in this change).** `scripts/new-video.mjs` and `scripts/kit_init.mjs` default to `--tag reuse-v1`, and `reuse-v1` does not contain the SRT export. After this
change is on `main`, create a new tag (for example `reuse-v2`) on the commit that has it and change the default in both scripts (`opt('--tag', 'reuse-v1')`) to that tag.
Until then, new repos must be made with `--tag <new-tag>` and the submodule must point at a commit that has `scripts/export_srt.mjs`.


## Loop check

Every video repo made with `scripts/new-video.mjs` gets a loop check: does the last frame of a clip (usually a vertical Short) lead into its first frame without a visible jump? It runs **after**
the render step, on rendered frames, and it is standalone (Node built-ins and the kit's own `scripts/loop_check*.mjs`; it imports nothing from `src/kit` and changes no composition).

**What it does.** For each selected composition it learns size and length with `remotion compositions`, then renders three stills with the repo's own Remotion (`remotion still`): the first frame,
the last frame and the frame one step before the last. It compares last against first: a pixel differs when a channel differs by more than `pixelThreshold` (0 to 255, default 8); the loop fails when
the share of differing pixels is above `threshold` (percent, default 0.5). It writes, into `out/loop-check/` (or `--out`):
- `loop_report.json`: the result of every composition (status, percentages, differing regions on a coarse grid, loop-safe periods, and the change of one normal step for comparison);
- `<id>_loop.png`: first | last | difference side by side, differing regions outlined;
- `frames/<id>/{first,prev,last}.png`.

On a failure it prints the region that does not match (top, middle, bottom, left, right) and the loop-safe periods for that duration: the periods that divide the clip length evenly (never shorter
than 0.5 s; a duration such as 14.999 s works), so repeating motion (a spinner, a pulse, a scrolling ticker) can be set to one of them. Exit code 1 when a loop is above the threshold or a frame could
not be rendered; 2 for bad usage or an invalid config (the message names the key and the allowed values).

**What a pass means.** The last frame matches the first frame within the threshold. It does not prove that the motion before the last frame is smooth, and it checks nothing about audio. A clip is
only called loopable when this check ran in GitHub Actions on a real render and passed.

**Settings** (`loop.config.json`, every key optional; a repo with no file works too):

| Key | Default | Meaning |
|---|---|---|
| `enabled` | `true` | `false` skips the check (exit 0). |
| `threshold` | `0.5` | Percent of pixels that may differ. |
| `compositions` | `[]` | Ids to check. Empty: every composition whose height is greater than its width. |
| `skip` | `[]` | Ids to ignore. |
| `frameTolerance` | `0` | Frames a period may miss the clip length and still count as loop-safe. |
| `pixelThreshold` | `8` | Per-channel difference (0 to 255) a pixel needs to count as different. |

**Local** (needs a working Remotion setup; renders three stills per composition): `npm run check:loop`, or `node kit/scripts/loop_check.mjs [--config loop.config.json] [--id <composition>] [--out <folder>] [--entry src/index.ts]`.

**CI.** `.github/workflows/loop-check.yml` (`workflow_dispatch` with an optional `id`, and `workflow_call`) checks out with `submodules: recursive` and `KIT_TOKEN`, runs `npm ci` (and `npm ci --prefix kit`
when the kit has a lockfile), runs the check and uploads `loop_report.json`, the `*_loop.png` images and the frames as the artifact `loop-check` (the upload runs even when the check fails; it is `continue-on-error`).
`shorts.yml` has a job `loop` with `needs: shorts` that calls it, so it starts after the Shorts are rendered. Remove that job to skip the check. Like `srt.yml`, it runs the script of the **`kit/` submodule**
(not the `@tag` of the reusable workflows) and stops with a clear message when the submodule is too old. The check renders its own stills, so it does not reuse the MP4 of the shorts job.

**An existing video repo picks it up** (needs a kit tag that contains `scripts/loop_check.mjs`, see below):
1. Move the submodule and the workflow pins to the new tag: `git -C kit fetch --tags && git -C kit checkout <new-tag> && git add kit`, and change `@reuse-v1` to `@<new-tag>` in `.github/workflows/*.yml`.
2. Run `node kit/scripts/kit_init.mjs . --tag <new-tag>`. It creates `.github/workflows/loop-check.yml` and `loop.config.json` and **keeps** every file that already exists, so an old `shorts.yml` stays as it is;
   the command prints the `loop` job to add under `jobs:` of `shorts.yml`.
3. Add `"check:loop": "node kit/scripts/loop_check.mjs"` to `package.json`.
4. Run the `Loop check` workflow by hand once (Actions tab, `workflow_dispatch`), and read the artifact `loop-check`.

**Kit tag (a maintainer step, not done in this change).** `scripts/new-video.mjs` and `scripts/kit_init.mjs` default to `--tag reuse-v1`, and `reuse-v1` does not contain the loop check. After this change is on
`main` (together with the SRT export if that is not tagged yet), create a new tag (for example `reuse-v2`) on the commit that has it and change the default in both scripts (`opt('--tag', 'reuse-v1')`) to that tag.
Until then, new repos must be made with `--tag <new-tag>` and the submodule must point at a commit that has `scripts/loop_check.mjs`. No tag was created or moved by this work.
