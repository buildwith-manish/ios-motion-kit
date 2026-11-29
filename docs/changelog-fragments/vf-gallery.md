## visual-flex gallery (P8)

- `Kit-Gallery[-Vertical|-Square]`: one still per pack, skin, chart type and layout; `npm run kit:gallery` builds the contact sheet through `kit:review` (CI artifact `gallery-contact-sheet`); also a QA suite.
- `npm run kit:style-check`: validates look, skin, layout, type usage of a project file (valid values listed in errors); warns on more than one pack, more than 2 skins, hard-coded colours.
- `npm run kit:ios-check`: iOS fidelity rules (fonts, weights, tabular figures, one accent, hairlines, card radii, easing, glow, Apple assets) with a per-scene table in the CI summary; `--static-only` runs in the fast job.
- `templates/video/video.project.styled.json`: sample project using a non-default pack, skin, layout and the iOS type system.
- docs/style-guide.md; docs/how-to-build-a-video.md and CLAUDE.md updated.

Migrating: nothing to change. Existing video repos keep working; run `npm run kit:style-check` on your project file to see warnings.
