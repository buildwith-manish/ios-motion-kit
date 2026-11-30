# studio-assets

- [x] 1. `scripts/kit_assets_fetch.mjs` + `kit:fetch-assets` (Release assets-v1, sha256 + zip-slip checks, gitignored public/kit/assets/); `assets-manifest.json`; `kit:assets-check` (manifest vs assets.index.json: names, files, sizes, objects have alpha; fetched files too)
- [x] 2. `src/kit/photos/`: PhotoLayer, ObjectStage, registry, placeholders, unit tests (`tests/kit/photos.test.ts`), demo Kit-Photos-Demo[-Vertical] with synthetic placeholders, CI suite `photos`
- [x] 3. Scene props `plate` / `object` on every scene (additive, default off); project validate/compile, `kit:style-check` names, token-lint + `kit:ios-check` scan `src/kit/photos`
- [ ] Release `assets-v1` must exist with `assets.zip` (sha256 in assets-manifest.json) before `kit:fetch-assets` works
