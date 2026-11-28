# scene-depth

- [x] Confirmed kit-main-ci green on main (324a40bc); typography-v1 already tagged.
- [x] Elevation tokens: `tokens/elevation.ts` (e0..e4 shadows + glassTier), `Theme.elevation` (optional, additive),
      wired into `midnight` (light/mono inherit). `elevationCss`/`elevationFilter` helpers.
- [x] `SceneSequenceRenderOptions.depth` ('off' default | 'subtle' | 'full'); `SceneLayer` wraps content in
      `DepthLayers` (+ `CameraRig` slow push at 'full') with per-depth idle drift and an elevation drop-shadow
      on the near layer. 'off' path unchanged.
- [x] Pure `sceneParallaxOffset()` + tests (tests/kit/sceneDepth.test.ts, 5/5 pass).
- [x] Demo: Kit-Scene-Depth-Off/Subtle/Full (device/stat/endCard subset), matrix entries in kit-main-ci.yml
      and kit-pr.yml.
- [ ] Push with [qa], poll CI, tag scene-depth-v1.
