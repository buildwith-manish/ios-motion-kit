## visual-flex-styles-v1

- New `StylePack` system (`src/kit/styles/`): systemDark, systemLight, six accent tints of each, and `money`; dark and light palettes from iOS system colours, glass tier, motion personality (calm / normal / punchy), density (airy / balanced / dense).
- `look` in `video.project.json` accepts a pack name or `{extends, overrides}` (overrides: `accent`, `motion`); contrast is validated per accent. `ocean`, `aurora`, `graphite`, `paper` are unchanged.
- `Theme.style` (optional) and `styleOf(theme)`; `deltaColor`, `deltaFill`, `gainLossMark`, `densityOf`.
- Shared plumbing: name registry `src/kit/project/registries/` (one file per part), `scripts/kit_token_lint.mjs` (+ config), `scripts/kit_stylepack_check.mjs`, docs/style-pack-api.md.
- Demo: Kit-Style-Demo, Kit-Style-Demo-Vertical.

Migrating: none needed; old looks and themes render the same. To use a pack set `"look": "systemDark"` (or `{"extends": ..., "overrides": ...}`) and build the theme with `packTheme(project.look, canvas)`.
