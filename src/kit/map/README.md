# kit/map additions

| Export | What | Key props (defaults) |
| --- | --- | --- |
| `<StateHeat>` | Topic-agnostic US state heat map: glass tile per state + DC on the 11 x 8 grid (`TILE_GRID_CELLS`, no GeoJSON), colour from a `ColorScale`, spring reveal, highlight. Pure function of `frame`. | `theme`, `frame`, `data` ({USPS: number\|null}), `scale`, `box`, `start` (0.6 s), `spread` (1.4 s), `order` ('value' lowest first \| 'rank' highest first \| 'grid'), `highlight`, `highlightAt`, `showValues` (false), `format` |
| `stateGridPositions`, `STATE_IDS` | All 51 cells exactly once, reading order. | |
| `valueColorIndex(v, domain, steps)` | Class index matching `makeColorScale`; clamps, -1 if missing, middle class if all equal. | |
| `stateRevealOrder`, `stateRanks`, `stateRevealTimes`, `stateTileProgress`, `stateTileEmphasis` | Deterministic reveal order, seconds-based timing (fps independent) and highlight state. | |
| `<FlyMap>` | Country and metro layers under one camera; optional theme overlay dims the base layers while keeping the highlight outline and pin overlays above it. | `frame`, `keyframes`, `dimOthers` (0..0.6, default 0) |
| `<MapPin>` | Glass pin anchored to a map point. `drop` opts into a spring that lands at `at` and grows a theme-colored ground shadow; unset preserves the existing drop. | `lat`, `lng`, `at` (seconds), `drop` (default unset) |
| `flightOrientationPlan`, `flightOrientationAt` | Per-leg pitch and bearing sampled on a spring in seconds; no orientation data is added when legs omit both angles. | `departs`, `lands`, `pitch` (0..60°), `bearing` (-180..180°) |
| `pinDropAt` | Pure landing-time drop geometry and ground-shadow scale. | `time`, `at` (seconds), `dropDistance` (px), spring options |
| `preflightDimAt` | Holds a dim amount during lead-in and releases it on a spring as the flight begins. | `time`, `start`, `flightStart` (seconds), `amount` |

Scene templates: `stateMap` and `flyToCity` (see `src/kit/scenes/README.md`). The older `tileGrid` scene is unchanged.
