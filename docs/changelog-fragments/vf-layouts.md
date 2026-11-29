## visual-flex-layouts-v1 (P4)

- New `src/kit/layouts/`: layout variants `hero`, `split`, `fullBleed`, `sidebar`, `stack` for `hook`, `takeaway`, `stat`, `comparison`, `ranking`, `neededVsEarned`; slot API (`LayoutFrame`, `layoutGeometry`) for charts to adopt later.
- Scene field `layout` (scene or `props`), registry `layout` names, `checkLayouts` + `resolveLayout`: unsupported scene type / format falls back to `default` with a `WARN` in `kit:project-check`.
- Demo `Kit-Layout-Demo[-Vertical|-Square]`, CI suite `layouts`.
- Migrating: nothing. No `layout` = unchanged output.
