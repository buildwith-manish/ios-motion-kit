# Layouts (visual-flex P4)

Layout variants for the main scene types. One scene, five frames: same content, same iOS look (theme tokens, `Glass`,
tabular figures), different composition. Pure, data-driven, plain JSON.

## Select a layout

```json
{"id": "rent", "type": "stat", "duration": 4, "layout": "split", "props": {"label": "Rent", "value": 1800}}
```

`layout` can sit on the scene or in `props`. Default (absent or `"default"`) = the template's own layout, pixel-identical to before.

| Layout | Idea | Formats |
|---|---|---|
| `hero` | title, one hero, support line, centred | all |
| `split` | hero beside the support block (row on long, column on shorts/square) | all |
| `fullBleed` | one glass panel fills the safe area, slots inside | all |
| `sidebar` | title + support in a side column, hero on the right | long only |
| `stack` | left-aligned column: title, hero, support | all |

Scene types with variants (`LAYOUT_SUPPORT` in `support.ts`): `hook`, `takeaway`, `stat`, `comparison`, `ranking`, `neededVsEarned`.
Not every scene type allows every layout (e.g. `ranking` has `sidebar`, `stack`, `fullBleed`).

## Fallback, never a crash

`resolveLayout(sceneType, layout, format)` returns `default` plus a warning for an unsupported scene type or format
(`ranking` + `sidebar` on shorts). `npm run kit:project-check` prints these as `WARN file: path: message`; a `layout` that
is not a string is an error; an unknown name fails with the valid list (registry `layout`).

## Slots and lint

Every layout draws four slots, each tagged `data-kit-role`: `title` (secondary), `hero` (hero), `support` (secondary),
`footer` (footer). Slot rects never overlap and stay in the title-safe rect, so layout lint, the scene budget and
max-simultaneous run unchanged. Geometry is pure: `layoutGeometry(layout, format, width, height, gap)`.

## Adopt the slot API (charts and new scene types)

```tsx
import {LayoutFrame} from '../layouts';
<LayoutFrame theme={theme} layout="split" content={(g) => ({title: 'Rent', hero: <Chart width={g.hero.width} />, support: <BigNumber />})} />
```

Add the scene type to `LAYOUT_SUPPORT` with the layouts and formats it handles, and an adapter case in `scenes.tsx`.
Chart types being built elsewhere are not listed yet; they get `default` with a warning until they adopt.

Demo: `Kit-Layout-Demo`, `-Vertical`, `-Square` (entry `src/kit/layouts/entry.tsx`, CI suite `layouts`).
