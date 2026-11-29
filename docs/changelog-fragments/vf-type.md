# Changelog fragment: visual-flex type (P6)

- New `src/kit/type/`: iOS text-style scale (largeTitle..caption), optical-size tracking, opt-in `typeSystem: "ios"` (`applyTypeSystem`), tabular / gradient / outline numerals, Nunito rounded role for badges and timers, kinetic variants `trackingSettle` and `baselineCascade`.
- Bundled Inter Display 400..700 (latin + latin-ext) and Nunito 600/700 (OFL, licenses in `public/kit/fonts`), width tables `inter-display-*.json`, `nunito-*.json`; font gate loads them and `typeSystemProblems` checks them; docs/fonts.md rows.
- `metricsForTheme` / `metricsForFace` (additive); `RevealText`, `NumberText`, `NumberToWord` use the Display table only for `typeSystem: "ios"` themes.
- Names registered as `textStyle`; `typeSystem` validated by `kit:project-check`.

Migrating: nothing required, defaults are unchanged. Video repos: re-copy `public/kit/fonts` (the scaffold copies all files) to use `typeSystem: "ios"`.
