# Fixed-frame visual baselines

Run `npm run test:visual` or `test:visual:update` **in CI only**. No local browser or renders.
The four compositions render at half scale into CI artifacts. A deterministic 2x box downsample
(`scripts/kit_visual_image.mjs`, pure-function tests in `tests/kit/visualImage.test.mjs`) produces
480-wide images for comparison and committed baselines, matching `docs/repo-rules.md`.
The comparison threshold remains 1% of pixels, with pixelmatch threshold 0.1 and antialias exclusion unchanged.

For the reveal-stack completion, only the tokens expectation was refreshed from CI artifact
`kit-visual-regression` in run `47410147306`. It predates intentional typography and midnight-glass
recipe changes; the unchanged parent run `47406933104` showed the same 11,198-pixel difference.
The other three expectations are the previous baselines, downsampled by the same pure function.
No visual check was skipped, tolerance raised, or production theme changed to satisfy the baseline.
