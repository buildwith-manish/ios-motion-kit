# Loop check: progress

Task: every new video repo (`node scripts/new-video.mjs`) gets a loop check that says whether a clip (usually a vertical Short) loops: the last
frame should lead into the first frame with no visible jump. It names the region that does not match and suggests loop-safe periods for repeating
motion. It runs AFTER the render, on rendered frames. Existing video repos pick it up with `node scripts/kit_init.mjs`.
Work is on `main`, one commit per step, prefix `loop-check:`.

## Step 1: inspection (what is in the repo today)

### How `templates/video/` reaches a video repo

| Script | What it copies | Existing files |
|---|---|---|
| `scripts/new-video.mjs <dir> --name <n>` | **Every file** under `templates/video/` (recursive walk). `__NAME__`, `__SLUG__`, `__COMP__`, `__KIT_TAG__`, `__KIT_URL__` and the literal `My-Video` are substituted. Then the kit fonts into `public/kit/fonts`, then it writes `package.json` (scripts are built inside the script: `dev`, `typecheck`, `still`, `export:srt`, `render`, plus the `kit:*` pipeline scripts rewritten to `kit/scripts/...`). | skipped, printed as `kept` |
| `scripts/kit_init.mjs <dir>` | Only template paths that start with `.github`, plus `data.manifest.json` and `srt.config.json` (explicit allow-list in the loop). Substitutes only `__KIT_TAG__`. Writes `.gitmodules` if missing. Prints a hint when an existing `render.yml` does not call `srt.yml`. | skipped, printed as `kept` |

Consequences for this feature:
- A new file under `templates/video/` reaches **new** repos with no change to `new-video.mjs`. The `package.json` script list is built in the script, so `check:loop` needs an edit there.
- `kit_init.mjs` already copies every `.github/**` file, so `loop-check.yml` is picked up automatically. `loop.config.json` is not under `.github`, so it needs adding to the allow-list.
- Because existing files are kept, an old `shorts.yml` in an existing repo is NOT changed. As done for the SRT export, `kit_init` prints the job to add when `shorts.yml` exists and does not call `loop-check.yml`.
- There are scaffold tests for the SRT export (`tests/kit/srtScaffold.test.ts`); the new tests follow the same pattern.

### How video repos call the kit's reusable workflows

- `templates/video/.github/workflows/{preview,qa,render,shorts}.yml` are thin callers:
  `uses: buildwith-manish/ios-motion-kit/.github/workflows/reusable-<x>.yml@__KIT_TAG__`, `with:` inputs, `secrets: inherit` (the private kit needs the secret `KIT_TOKEN`).
- `shorts.yml` calls `reusable-shorts.yml` with `comps` (a JSON array of vertical composition ids). That reusable workflow renders each short as an MP4 (matrix job) and
  uploads `short-<comp>`. The caller can only add jobs before or after the `uses:` job.
- `srt.yml` is the one workflow that lives in the video repo itself (`workflow_dispatch` + `workflow_call`). It checks out with `submodules: recursive` and `token: KIT_TOKEN`
  and runs a script **of the `kit/` submodule** (not of the `@tag`), after checking that the script exists. `render.yml` calls it as a job that the render job `needs`.
  The loop check follows exactly this pattern.
- The reusable workflows install dependencies with `npm ci` in the caller and `npm ci --prefix kit` when `kit/package-lock.json` exists.

### Which kit tag new repos pin

`reuse-v1`: the default of `--tag` in both `new-video.mjs` and `kit_init.mjs`, used for `__KIT_TAG__`. The `kit/` submodule is a separate pointer (a commit) chosen by whoever runs
`git submodule add`. `reuse-v1` does not contain the loop check, so a new tag is needed (see the tag note in `docs/ci-reuse.md`). I do not create or move a tag.

### Remotion facts the CLI relies on (read from the pinned `@remotion/cli` 4.0.548 sources, nothing rendered)

- `remotion compositions <entry>` prints one line per composition: `id`, fps, `WxH`, and `<frames> (<s> sec)` or `Still` (duration 1). It reads `remotion.config.ts`, so the scaffold's
  `ios-motion-kit` alias works. This gives width, height, fps and duration without rendering anything.
- `remotion still <entry> <id> <file> --frame=<n>` renders one frame. The CLI passes explicit frame numbers (0, last, last-1), computed from the duration above.

### Design decisions

- **No new dependencies, no pngjs.** `pngjs` and `pixelmatch` are kit *devDependencies*; a scaffolded video repo's `package.json` does not carry them, and `kit/node_modules` is only
  installed by some workflows. So the PNG reader and writer are written with `node:zlib` (`scripts/loop_check_png.mjs`: 8/16-bit grey, RGB, palette, grey+alpha, RGBA, non-interlaced; writes RGBA).
- **Pure core stays pure.** `scripts/loop_check_lib.mjs` has no I/O: periods, loop-safety, frame comparison (raw RGBA arrays), region naming. PNG and rendering are in the other two files.
- **What "differs" means.** A pixel differs when any channel differs by more than a per-channel threshold (0 to 255, default 8, config key `pixelThreshold`). The config key `threshold` is the allowed
  percentage of differing pixels (default 0.5). The check fails (exit 1) when the percentage is above `threshold`.
- **The frame one step before the last** is rendered to tell a jump from ordinary motion: the report carries the change of one normal step (`prev` to `last`) next to the loop step (`last` to `first`), and the
  CLI prints a note when the two are alike. It does not change the pass/fail rule.
- **`frameTolerance`** (frames, default 0): how many frames a period may miss the clip length and still count as loop-safe (used by `isLoopSafe` and the period suggestions).
- **Exit codes**: 0 passed / skipped, 1 difference above the threshold or a frame could not be rendered, 2 bad usage or invalid config.
- **Which compositions**: `--id` wins (any composition). Else `compositions` of the config (all must exist). Else every composition whose height is greater than its width, minus `skip`. Stills (1 frame) are never checked.

### Files I will add or change

Added (kit):
- `scripts/loop_check_lib.mjs` (pure functions), `scripts/loop_check_png.mjs` (PNG codec on `node:zlib`), `scripts/loop_check.mjs` (CLI)
- `tests/kit/loopCheckLib.test.ts`, `tests/kit/loopCheckCli.test.ts`, `tests/kit/loopCheckScaffold.test.ts`
- `docs/loop-check-progress.md` (this file)

Added (template, reaches new repos through `new-video` and `kit_init`):
- `templates/video/loop.config.json`
- `templates/video/.github/workflows/loop-check.yml` (`workflow_dispatch` + `workflow_call`; checkout with `KIT_TOKEN`, run the check, upload `loop_report.json` and the images)

Changed:
- `templates/video/.github/workflows/shorts.yml`: new job `loop` after the `shorts` job (`needs: shorts`, calls `./.github/workflows/loop-check.yml`)
- `scripts/new-video.mjs`: `check:loop` script
- `scripts/kit_init.mjs`: also copies `loop.config.json`; prints a hint when an existing `shorts.yml` does not call `loop-check.yml`
- `README.md`, `docs/ci-reuse.md`, `templates/video/README.md`, `templates/video/CLAUDE.md`: usage

Not changed: any composition, component or animation; `src/kit/**`; `reusable-*.yml`; the other scripts; `package.json` of the kit.

## Step 5: template hook-up (done)

- `templates/video/.github/workflows/loop-check.yml`: `workflow_dispatch` (optional `id`) and `workflow_call`; checkout with `submodules: recursive` and `KIT_TOKEN`; stops with a clear message when `kit/scripts/loop_check.mjs` is missing; `npm ci` (+ `npm ci --prefix kit`); runs the check; uploads `loop_report.json`, `*_loop.png` and the frames as artifact `loop-check` (also when the check fails, `continue-on-error`).
- `templates/video/.github/workflows/shorts.yml`: job `loop` (`needs: shorts`, calls `./.github/workflows/loop-check.yml`, `secrets: inherit`).
- `scripts/new-video.mjs`: `check:loop` script. `scripts/kit_init.mjs`: copies `loop.config.json` (the workflow was already covered by the `.github` rule) and prints the job to add when an existing `shorts.yml` does not call `loop-check.yml`.
- `tests/kit/loopCheckScaffold.test.ts`: 7 tests (new files appear, existing files and edited config are kept, hint for an old `shorts.yml`, tag filled in).

## Step 6: docs and tag note (done)

Usage in `README.md`, `docs/ci-reuse.md` ("Loop check", including how an existing repo picks it up), `templates/video/README.md` and `templates/video/CLAUDE.md`.

**Kit tag: not created, not moved.** A new tag (for example `reuse-v2`) must be created on a commit that has the loop check, and the default `--tag` in `scripts/new-video.mjs` and `scripts/kit_init.mjs` (`opt('--tag', 'reuse-v1')`) must be changed to it. Until then, new repos need `--tag <new-tag>` and a `kit/` submodule pointing at a commit with `scripts/loop_check.mjs`.

## Built and checked

Checked locally (Node 20, `npx vitest run tests/kit/loopCheck`: 70 tests, all passed; nothing rendered):
- `scripts/loop_check_lib.mjs`: `loopPeriods`, `isLoopSafe`, `compareFrames`, region naming, threshold rule (25 unit tests, including floating-point durations such as 14.999).
- `scripts/loop_check.mjs` and `scripts/loop_check_png.mjs`: argument parsing, config validation messages, composition selection, report and image writing, exit codes, tested against a fake `remotion` that renders nothing.
- `templates/video/loop.config.json` equals the CLI defaults.
- Scaffold output of `new-video.mjs` and `kit_init.mjs`: new files appear, existing files are kept, the `check:loop` script, the `loop` job in `shorts.yml`, the hint for an old `shorts.yml`.
- The SRT scaffold tests still pass.

## Not verified

- **Nothing ran in GitHub Actions yet.** `loop-check.yml`, the `loop` job in `shorts.yml` and the real `remotion compositions` / `remotion still` calls have never run on a real render. So no clip is claimed to loop cleanly.
- The output format of `remotion compositions` (parsed by the CLI) was read from the pinned `@remotion/cli` sources, not run.
- Chromium start-up, the cache key and the runtime of three stills per composition on `ubuntu-latest`.
- The artifact upload paths (`out/loop-check/...`) and the `always()` upload condition on a failing run.
- That a scaffold's `shorts.yml` placeholder ids (`My-Short-1`, `My-Short-2`) are replaced by real ones before the `loop` job is expected to pass.
- The tag note: a new kit tag and the changed defaults are still to be done by the maintainer.
- A pass only means the last frame matches the first within the threshold. It does not prove the motion is smooth, and audio is not checked.
- The type check of the kit (`tsc`) was not run for this change.
