# Style pack API (stable)

Style packs give every video the same iOS look with a few real choices: palette (dark and light), glass tier,
motion personality, density. Other parts of the visual-flex task read style **only** through this API.

## Reading style from a theme

```ts
import {styleOf, deltaColor, deltaFill, gainLossMark, densityOf} from '../styles';
const s = styleOf(theme);   // always defined, also for midnight / light / mono
s.gain, s.loss              // text-safe colours (contrast passes on canvas and every glass tier)
s.gainFill, s.lossFill      // graphics: bars, rings, lines (>= 3:1 on the base background)
s.neutral                   // flat / no change
s.glassTier                 // 'card' | 'pill' | 'chip' | 'sheet': tier for hero panels (draw glass only via <Glass tier=...>)
s.motion                    // 'calm' | 'normal' | 'punchy'
s.density                   // 'airy' | 'balanced' | 'dense'; limits via densityOf(theme)
```

| Need | Use |
|---|---|
| Accent fill / accent text / text on accent | `theme.colors.accent` / `theme.colors.accentText` / `theme.colors.onAccent` |
| Surfaces | `theme.colors.background.deep / base / lift` |
| Text levels | `theme.colors.text.primary / secondary / tertiary` |
| Gain / loss text | `styleOf(theme).gain / loss` or `deltaColor(theme, delta)` |
| Gain / loss fill | `styleOf(theme).gainFill / lossFill` or `deltaFill(theme, delta)` |
| Arrow and sign for a delta | `gainLossMark(delta)` -> `{kind, arrow, sign}` (**always show it; colour is never the only cue**) |
| Springs, stagger, durations | `theme.motion.*`: already scaled by the personality. Never hard-code a gap or response time |
| Text / label / bullet / row limits | `densityOf(theme)` -> `{headlineChars, labelChars, bullets, rows}` |

Rules: colours from the theme only (no raw hex), sizes through `unit(theme)`, springs from `theme.motion`, glass only through `<Glass>`.
Gain and loss differ in lightness by >= 1.4 : 1 in every pack (red/green safe); the arrow still carries the meaning.

## Packs

| Name | Notes |
|---|---|
| `systemDark`, `systemLight` | iOS system colours, accent = system blue, normal motion, balanced density |
| `systemDark<Tint>`, `systemLight<Tint>` | same pack, only the accent changes. Tints: `Blue Green Orange Indigo Pink Teal` (e.g. `systemDarkPink`) |
| `money` | green gain (also the accent), red loss, neutral grays; calm motion, dense text |

Every pack has a dark **and** a light palette; `appearance` is the default (`systemLight` starts light, the rest dark).
Existing looks (`ocean`, `aurora`, `graphite`, `paper`) are unchanged.

| Personality | Spring response | Stagger | Duration |
|---|---|---|---|
| calm | x1.25 | x1.3 | x1.25 |
| normal | x1 (kit default) | x1 | x1 |
| punchy | x0.8 | x0.75 | x0.8 |

| Density | headline | label | bullets | rows |
|---|---|---|---|---|
| airy | 48 | 28 | 4 | 6 |
| balanced | 64 | 36 | 5 | 8 |
| dense | 84 | 48 | 7 | 12 |

Density limits are enforced by `kit:project-check` on literal scene props (`title`, `headline`, `label`, `bullets`) for pack looks only.

## Using a pack in `video.project.json`

```json
{"look": "systemDarkIndigo"}
{"look": {"extends": "money", "overrides": {"accent": "#FF6A00", "motion": "punchy"}}}
```

Only `accent` (6-digit hex) and `motion` can be overridden. The accent is checked in the dark and light appearance:
`accentText`, `onAccent`, gain and loss are re-derived so contrast passes, and an accent that still breaks a row (a very
bright orb behind text) fails `kit:project-check` with the failing row.
`compileEpisode` returns `stylePack: {name, overrides}` for pack looks; build the theme with
`packTheme(project.look, canvas, appearance?)` (undefined for the four old looks).

## Building a theme in code

```ts
import {STYLE_PACKS, themeFromPack} from '../styles';
const theme = themeFromPack(STYLE_PACKS.money, 'light', {accent: '#FF6A00'}, CANVAS.vertical30);
```

## Name registry (for the parallel parts)

`src/kit/project/registries/` has one file per part: `styles.ts`, `skins.ts`, `charts.ts`, `layouts.ts`, `motion.ts`, `type.ts`, `props.ts`.
Each exports a `NameRegistry` (`{look?, skin?, layout?, sceneType?, transition?, camera?, textStyle?}`, arrays of names).
`index.ts` aggregates them: `validNames(kind)`, `unknownNameMessage(kind, value)`. `kit:project-check` rejects unknown
names with `file: path: unknown <kind> "x" (valid: a, b, c)` for `skin` (project, scene or `props`), scene/props `layout`, `transition`,
`camera`, `textStyle` when the value is a string, and for scene `type`. Fill **only your own file**.

## Checks

- `node scripts/kit_stylepack_check.mjs`: every pack x both appearances: contrast table, safe-area insets, gain/loss separation (CI `fast` job).
- Kit-Style-Demo[-Vertical] runs through the contrast, safe-area and motion audits in the QA matrix (suite `styles`).
- `node scripts/kit_token_lint.mjs`: raw hex / px in the files listed in `scripts/kit_token_lint.config.json` (add your folder to `include`; token definition files go in `allowHex`; a line with `lint-allow` is skipped).
