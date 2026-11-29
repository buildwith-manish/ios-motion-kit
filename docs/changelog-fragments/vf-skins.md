### visual-flex-skins-v1: chart skins
- `skin` (`glass`, `flat`, `outline`, `gradient`, `minimal`) on `<Chart>`, marks (`LineMark`, `AreaMark`, `BarMark`, `PointMark`, `WaterfallMark`), `SectorMark`, `SlopeChart`, the `chartHeadline` scene, a scene (`skin`) and the project (`skin`). `patterns` adds print-safe hatches / dashes. Waterfall gain / loss use the style pack's semantic fills and ▲ / ▼ labels when a skin is set.
- New: `src/kit/charts/skins.ts`, `skinPaint.tsx`, `SkinDemo.tsx`, demo `Kit-ChartSkins-Demo[-Vertical]`, registry names in `registries/skins.ts`.
- Migrating: none. Unset `skin` is the original look.
