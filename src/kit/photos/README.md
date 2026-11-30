# photos: topic plates and object cutouts

Opt-in imagery for scenes: a blurred, scrimmed **plate** behind the content and a cutout **object** in front of it. Default off, so old videos render unchanged.

| Piece | What |
|---|---|
| `PhotoLayer` | Topic plate in the left third (top third in portrait): scrim (`auto`/`dark`/`light`), blur 0-24, vignette, slow push. Fades into the page background. |
| `ObjectStage` | Cutout centred in the plate column: theme elevation shadow (`e3` default), subtle float, spring entrance. |
| `plateRegions`, `contentTheme` | Pure geometry: plate = first third, content = the other two thirds. Scene templates are laid out in `contentTheme(theme)`. |
| `platePush`, `objectPose`, `resolvePlate`, `scrimColor`, `clampBlur` | Pure functions of time / theme tokens (all colours come from the theme). |
| registry | `PLATE_NAMES`, `OBJECT_NAMES`, `assetPath`, `assetEntry` from `assets.index.json`. Unknown name: error listing valid names. File missing: `MissingAssetError` naming the fix. |
| `PhotoSourceProvider`, `placeholderPlate/Object` | `photos="placeholder"` draws synthetic images in code (CI demos, no downloads). |

## Scene props

```json
{"id": "rent", "type": "stat", "duration": 4, "props": {"label": "Median rent", "value": 2100, "plate": "housing", "object": "house"}}
{"plate": {"name": "housing", "scrim": "dark", "blur": 12, "vignette": 0.6, "push": 0.04}, "object": {"name": "keys", "float": false, "size": 0.7}}
```

`plate` works on every scene type; `object` on every type except `device`, whose own `object` (`lockScreen` / `walletCard`) keeps its meaning. Both go in `props` or on the scene. `kit:project-check` and `kit:style-check` list valid names for unknown ones. `SceneSequence photos="placeholder"` switches to synthetic images.

## Assets

Files are not in git (1 MB rule). `npm run kit:fetch-assets` downloads Release `assets-v1` (`assets.zip`, checksums in `assets-manifest.json`) into `public/kit/assets/` (gitignored). From a video repo: `node <kit>/scripts/kit_assets_fetch.mjs --dest-root .`.
`npm run kit:assets-check` verifies the manifest against `assets.index.json` (names, files, sizes, alpha on every object) and, when fetched, the files themselves (`--require-files` fails if not fetched).
A new asset set gets a new tag (`assets-v2`): `node scripts/kit_assets_check.mjs --write-manifest --zip assets.zip --dir <unpacked> --tag assets-v2`. Releases are never overwritten.

Demo: `Kit-Photos-Demo[-Vertical]` (`src/kit/photos/entry.tsx`, CI suite `photos`).
