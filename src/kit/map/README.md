# kit/map additions

| Export | What | Key props (defaults) |
| --- | --- | --- |
| `<StateHeat>` | Topic-agnostic US state heat map: glass tile per state + DC on the 11 x 8 grid (`TILE_GRID_CELLS`, no GeoJSON), colour from a `ColorScale`, spring reveal, highlight. Pure function of `frame`. | `theme`, `frame`, `data` ({USPS: number\|null}), `scale`, `box`, `start` (0.6 s), `spread` (1.4 s), `order` ('value' lowest first \| 'rank' highest first \| 'grid'), `highlight`, `highlightAt`, `showValues` (false), `format` |
| `stateGridPositions`, `STATE_IDS` | All 51 cells exactly once, reading order. | |
| `valueColorIndex(v, domain, steps)` | Class index matching `makeColorScale`; clamps, -1 if missing, middle class if all equal. | |
| `stateRevealOrder`, `stateRanks`, `stateRevealTimes`, `stateTileProgress`, `stateTileEmphasis` | Deterministic reveal order, seconds-based timing (fps independent) and highlight state. | |

Scene template: `stateMap` (see `src/kit/scenes/README.md`). The older `tileGrid` scene is unchanged.
