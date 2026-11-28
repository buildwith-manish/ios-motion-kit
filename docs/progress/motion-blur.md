# motion-blur
- [x] blurFromVelocity + tests/kit/blur.test.ts
- [x] MotionBlur (SVG 7-tap offset average), TransitionScene/CameraRig opt-in: pre-existing, default off, cap 20
- [x] Demo Kit-MotionBlur-Demo + QA matrix (contrast/safe-area/motion) in main+pr CI
- [x] Perf job blur-perf (kit_blur_perf.mjs)
- [x] CI green on 18ecf18; perf 1080p60 software GL: off 216.6 ms, on 1063.7 ms (4.91x, +847 ms/frame); tagged motion-blur-v1
- QA samples at rest only (1.8, 3.5 s): push exits the safe area by design
