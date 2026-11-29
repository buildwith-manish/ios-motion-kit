# __NAME__

One file, `video.project.json`, describes this episode; the kit compiles it into scenes.

1. Add each dataset file under `data/` (JSON) and describe it in `data.manifest.json` (`npm run kit:data-check -- --write-hashes`).
2. Replace every `UNKNOWN` in `video.project.json` and `scripts/lines.csv`. Numbers come from datasets through `bind` or preset params, never typed in.
3. `npm run kit:project-check` (add `-- --strict` to fail on leftover `UNKNOWN`). Presets: `countdown-short`, `before-after`, `top-10-recap`.
