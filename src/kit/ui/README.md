# kit/ui

Frame-driven glass UI primitives for explainer scenes. Pass seconds and a frame; each component springs in at `start`
and can spring out at `end`. No component reads the Remotion clock. Styles inherit radius, spacing, type, colour and
glass tiers from the supplied theme or nearest `ThemeProvider`.

```tsx
import {Button, ListGroup, Pill, Toggle, ToggleSwap, Widget} from '../kit';

<Pill frame={frame} start={0.3} expandAt={1.2} label="Budget" expandedContent="Monthly plan" />;
<Widget frame={frame} start={0.5} label="Rent" value="$2,000" delta="+2.4%" />;
<ListGroup frame={frame} start={0.8} rows={[{id: 'home', icon: 'wallet', label: 'Housing', value: '$2,000'}]} />;
<Button frame={frame} start={1} pressAt={2.4} label="Review" variant="primary" />;
<Toggle frame={frame} start={0.4} changedAt={1.4} checked stretch />;
<ToggleSwap frame={frame} start={0.4} changedAt={1.4} from={{value: 72}} to={{value: 64, tone: 'negative'}} format="int" />;
```

## API

| Export | Purpose | Time-driven props |
| --- | --- | --- |
| `<Pill>` | Compact-to-expanded glass capsule. | `frame`, `start`, `expandAt`, `end` |
| `<Chip>` / `<Badge>` | Compact label and semantic status. | `frame`, `start`, `end` |
| `<Button>` | Primary/secondary visual control with a spring press. | `frame`, `start`, `pressAt`, `end` |
| `<Toggle>` | Animated state indicator; `stretch` opts into a traveling thumb stretch (default off). | `frame`, `start`, `changedAt`, `end` |
| `<ToggleSwap>` | Rolls numbers with `NumberText`, swaps strings with `NumberToWord`; negative tone adds a minus and down arrow. | `frame`, `start`, `changedAt` |
| `<Segmented>` | Animated selection indicator. | `frame`, `start`, `selectionAt`, `end` |
| `<ListGroup>` / `<ListRow>` | Rounded grouped rows with icon tiles and dividers. | `frame`, `start`, `rowStagger`, `end` |
| `<AlertCard>` | Generic icon, title and body card. | `frame`, `start`, `end` |
| `<Widget>` | Label, number, optional sparkline and delta slot. | `frame`, `start`, `end` |
| `<Sheet>` / `<Tooltip>` | Bottom-rising summary surface and anchored hint. | `frame`, `start`, `end` |
| `uiMotionAt`, `uiSpringProgress` | Pure presence and spring progress helpers. | seconds, fps and frame |
| `<MonogramTile>` | Glass tile, 1-3 letters, fill tone by stable hash of `id`, optional corner rank badge. No frame prop (static). | — |
| `<StateBadge>` | `MonogramTile` pinned to a 2-letter US state abbreviation, optional value line. | — |

`src/kit/ui/TilesDemo.tsx` / `tilesEntry.tsx` register `Kit-Tiles-Demo` (landscape) and `Kit-Tiles-Demo-Vertical`
(1080x1920): cities, states and companies, same two components. Asset policy for any non-monogram graphic: `docs/assets.md`.

`src/kit/ui/UiDemo.tsx` registers landscape, vertical and 30 fps dashboard compositions. Use
`src/kit/ui/entry.tsx` with the QA scripts' `--entry` option to inspect them independently.
