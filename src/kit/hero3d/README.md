# hero3d
One real-3D hero object per scene. Imports three, so import from `src/kit/hero3d` (not the kit index).
| Export | What |
|---|---|
| `Hero3D {object: 'card'\|'coin'\|'barStack', frame, orbit?, values?, start?, real3d?}` | key + rim light, contact shadow, soft env reflection; colours from theme tokens |
| `orbitAt(frame, fps, opts)` | pure slow orbit camera pose |
| `barHeights(values, maxH, minH)`, `barGrow(...)` | pure bar data to world heights, staggered grow |
| `selectRenderer({real3d, webgl})` | `'three'` or `'css'`; css = `HeroCss` (Tilt3D), never blank |
Fixed `dpr={1}`; no clock, no randomness. Demo: `Kit-Hero3D-Demo` (`src/kit/demo/hero3dEntry.tsx`, 270 frames at 30 fps). CI: `hero3d` (4 parts) + `hero3d-merge`.
