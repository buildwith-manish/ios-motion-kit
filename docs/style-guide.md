# Style guide: which pack, skin and layout when

The kit ships a family of packs, skins and layouts with an iOS look, and checks that enforce it. **The iOS look is a default, not a requirement.** What is not optional is the quality of motion and the safety rules below. For videos whose hero scenes are designed by hand (their own look, their own objects), see [studio-direction.md](studio-direction.md): that is the preferred route when a video must look unique.

## Universal rules (every video, kit scene or bespoke, any look)
1. **Springs, not linear easing.** Motion comes from the kit's spring presets. Smooth, weighted motion is what the kit is for.
2. **One accent per scene.** Gain and loss colours are the only other colours, and they always come with an arrow or a sign, never colour alone.
3. **Numbers are tabular** and roll into place rather than swapping.
4. **Original art only.** No Apple logos, SF Pro, SF Symbols, or real bank, card or brand logos: use `MonogramTile` and fictional names. Icons are drawn in code. Fonts are OFL or Apache with the licence bundled (docs/fonts.md).
5. **Theme tokens only.** No raw hex colours or raw px values in components or in a project file.
6. **Readable and safe.** Contrast, safe area, motion audit, layout lint and loudness checks apply to every scene, including bespoke ones.

## iOS-look rules (kit packs and kit scenes; optional for bespoke scenes)
These define the kit's own look and are enforced by `kit:ios-check` on the kit's source and its template projects. A bespoke scene may replace them with its own world, defined once as tokens in the video repo.
1. **iOS typography.** Inter and Inter Display (Inter Display from 20 px up), weights 400-700 (semibold is the heaviest headline). Nunito only for badges and timers (`roundedBadge`, `roundedTimer`). No serif, mono, newspaper, terminal or retro looks.
2. **Hairline edges, continuous corners.** Cards and sheets come from `Glass` and `theme.radius`; edges are one hairline. Glass only through the `Glass` component.
3. **No glow, no confetti.**

## Choosing between a kit scene and a bespoke scene
| Use a kit scene when | Use a bespoke scene when |
|---|---|
| The moment is plain: a disclaimer, method note, chapter card, simple stat | The beat is a hero idea that should look like nothing else |
| Speed and consistency matter more than uniqueness | The video must look unique to its channel or story |
| The look should match the kit's iOS family | The video has its own world (palette, light, materials) |

A video can mix both. Keep one pack for its kit scenes, chosen to sit close to the bespoke world (accent, background), and take motion from the kit in both.

## One pack per video
`look` in `video.project.json` is a pack name. Pick one and keep it for the whole video; change the appearance by choosing the dark or light variant of the same family for the *series*, not by switching mid-video.

| pack | use it for |
|---|---|
| `money` | money, rates, costs, pay: gain green is the accent, calm motion, dense layout |
| `systemDark` | the default for shorts and evening viewing; neutral blue accent |
| `systemLight` | long explainers watched in daylight, tables of figures, print-like clarity |
| `systemDark<Tint>` / `systemLight<Tint>` (Blue, Green, Orange, Indigo, Pink, Teal) | give a series or channel its own colour: choose one tint per series and reuse it in every episode |

Do: use `{"extends": "systemDark", "overrides": {"accent": "..."}}` only for a brand accent that passes contrast (the check tells you). Don't: set a different `look` on single scenes, or mix a tinted pack with the `money` pack.

## At most two skins
`skin` changes how chart marks are drawn; geometry and animation stay the same.

| skin | use it for |
|---|---|
| `glass` | the default look; hero charts with a few series |
| `flat` | dense data, many bars, anything that will be shrunk; add print-safe patterns for colourblind viewers |
| `outline` | secondary charts next to a hero number; works best on light packs |
| `gradient` | one series that tells a trend (line or area) |
| `minimal` | small multiples, sparklines, many series |

Use one skin for the whole video and, at most, one more for a deliberate contrast. Don't give every chart its own skin.

## Layout by story
`layout` (scene or `props`) re-frames the same content. Unsupported combinations fall back to `default` with a warning in `kit:project-check`.

| layout | use it for |
|---|---|
| `default` | anything; the scene template draws itself |
| `hero` | one big figure with a short line under it |
| `split` | before and after, this against that |
| `fullBleed` | hooks and openers where the title is the whole scene |
| `stack` | rankings, comparisons and checklists in vertical shorts |
| `sidebar` | a ranking or list with the context beside it (landscape) |

## Charts
Base marks (`line`, `area`, `bar`, `stacked`, `sector`, `waterfall`) plus the `chartHeadline` kinds `lollipop`, `dumbbell`, `bump`, `treemap`, `calendar`, `gauge`, `flow`, `histogram`, `bullet`, `scatter`. Pick the kind that answers the one question of the scene: change over time (line), parts of a whole (sector, treemap), rank movement (bump), before against after (dumbbell), a distribution (histogram). One chart per scene; direct-label instead of a legend when you can.

## Type and motion
- `"typeSystem": "ios"` gives Inter Display for display roles and the iOS text-style names (`largeTitle` ... `caption`). Use it for finance and data shorts.
- Calm packs default to calm transitions. Use one transition family per video and at most one named camera move (`slowPush`, `parallaxDrift`, `rackFocus`) per scene. Set `motionTier: "calm"` on scenes that carry a lot of text or numbers.

## Checks to run
```
npm run kit:project-check           # names, data, scene fields
npm run kit:style-check             # pack / skin / layout / type usage, hard-coded colours
npm run kit:ios-check               # iOS fidelity (source scan; the DOM table runs in CI)
npm run kit:gallery                 # contact sheet of everything (CI only: Chromium)
```
`kit:style-check` warns when a video mixes packs, uses more than 2 skins, or hard-codes a colour. Fix the warning; do not silence it.

## Do and don't
| Do | Don't |
|---|---|
| One pack, at most two skins, one transition family | Switch look per scene |
| Number plus arrow or sign for gain and loss | Colour alone for gain or loss |
| `MonogramTile` and fictional names | Real brand, bank or card logos |
| Add a pack, skin or layout through its registry | Hard-code a name in a scene |
| Fix a failing check at the cause | Loosen a threshold |
