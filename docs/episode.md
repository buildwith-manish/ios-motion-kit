# Episode projects: a video as data

One `video.project.json` describes a whole episode. `compileEpisode` (pure, deterministic) turns it into `SceneDefinition[]`; new topics are new data, not new code.

```json
{
  "version": 1, "name": "My episode", "format": "shorts", "look": "ocean", "script": "scripts/lines.csv",
  "datasets": ["rent"],
  "scenes": [
    {"id": "open", "type": "hook", "duration": 3, "props": {"title": "..."}, "lines": ["s01"]},
    {"id": "big", "type": "stat", "duration": 5, "props": {"label": "Median rent", "format": "usd"}, "bind": {"value": "rent.median"}, "lines": ["s02"]},
    {"id": "top", "preset": "top-10-recap", "params": {"title": "Recap", "rows": "rent.rows"}, "lines": ["s03"]}
  ]
}
```

| key | meaning |
|---|---|
| `format` | `shorts` 1080x1920, `long` 1920x1080, `square` 1080x1080 (all 30 fps) |
| `look` | `ocean`, `aurora`, `graphite`, `paper`: atmosphere + finish |
| `datasets` | ids from `data.manifest.json` (bound ids are added automatically) |
| `scenes[].type` + `duration` + `props` | any kit scene type (see src/kit/scenes/README.md); `props` are literal fields |
| `scenes[].bind` | `{field: "datasetId.path"}`: the value is read from the dataset's JSON file (`rows.0.value`, slices `rows.5:10`). `value`, `from`, `to`, `startValue`, `end` must resolve to numbers |
| `scenes[].preset` + `params` | a recipe that expands to several scenes (below) |
| `scenes[].lines` | script line ids spoken in the scene; each id once, checked against `script` (`id,text` CSV or JSON) |

**Source line:** every scene with bound data gets `Source: ...` built from the manifest (`sourceLine`). Types with a `source` slot (`method`, map scenes, `chartHeadline`) carry it themselves; for the rest a closing "Sources" scene is added (before an `endCard`), unless `"autoSources": false`.

**Presets** (rows are `[{id, label, value}]` in rank order, 1 = top): `countdown-short` (`title`, `rows`, `count` 1-10, `format?`, `closing?`: a hook, then one stat per rank from N down to 1), `before-after` (`title`, `label`, `before`, `after`, `format?`, `closing?`: a hook and a `valueChange`), `top-10-recap` (`title`, `rows` with 10+ rows, `format?`, `closing?`: two recap cards, ranks 6-10 then the top 5). A preset's `lines` go to its first scene.

## Commands

- `npm run kit:project-check [-- --root <dir> --strict --print]` validates and compiles (and runs the kit's own sequence checks). Every problem prints `file: JSON.path: message`. `UNKNOWN` placeholders print as TODO and fail only with `--strict`. Exit 0 ok, 1 problems, 2 could not run.
- `npm run kit:episode -- new <name> [--dir <parent>] [--format shorts|long|square]` creates `<parent>/<slug>/` with a sample project (UNKNOWN placeholders, no numbers), an empty manifest, `data/`, `scripts/lines.csv`. Never overwrites.
- `npm run kit:episode -- build` writes `data/datasets.bundle.json` (the manifest's JSON datasets) for the Remotion Root; the video template's Root compiles the project with `compileEpisodeOrDraft`, which shows a "Project incomplete" card instead of failing while placeholders remain.

Dataset files must be JSON to be bound; dataset ids must not contain dots. Demo: `Kit-Episode-Demo` (`src/kit/project/sample/`, synthetic data).

## Style packs (look)

`look` also accepts an iOS style pack (`systemDark`, `systemLightPink`, `money`, ...) or `{extends, overrides}` with `accent` / `motion`. Unknown names fail `kit:project-check` and list the valid values. See [style-pack-api.md](style-pack-api.md).
