# iOS type system (opt-in)

Default output is unchanged. Opt in with `"typeSystem": "ios"` in video.project.json (validated by `kit:project-check`; the compiled
episode echoes it) and apply it to the theme: `applyTypeSystem(packTheme(project.look, canvas), project.typeSystem)`.
Everything lives in `src/kit/type/` (exported through the kit index); demo `Kit-TypeSystem-Demo[-Vertical]` (`src/kit/type/entry.tsx`).

## Text styles

`iosTextStyle(theme, name, {scale?, color?, weight?, tabular?})` with `largeTitle, title1, title2, title3, headline, body, callout, subhead, footnote, caption`.
Sizes are design px at the 1080 short side, scaled for video and never below the 28 px text floor.

| Style | iOS pt | px | Line height | Weight | Face |
|---|---|---|---|---|---|
| largeTitle | 34 | 88 | 1.20 | 600 | Inter Display |
| title1 | 28 | 72 | 1.21 | 600 | Inter Display |
| title2 | 22 | 60 | 1.27 | 600 | Inter Display |
| title3 | 20 | 52 | 1.25 | 600 | Inter Display |
| headline | 17 | 44 | 1.29 | 600 | Inter |
| body | 17 | 40 | 1.29 | 400 | Inter |
| callout | 16 | 38 | 1.31 | 400 | Inter |
| subhead | 15 | 36 | 1.33 | 400 | Inter |
| footnote | 13 | 32 | 1.38 | 400 | Inter |
| caption | 12 | 30 | 1.33 | 500 | Inter |

Tracking follows optical size (`iosTracking(sizePx, face, weight)`): the display face tightens from about -0.02 em at 52 px to -0.045 em at 200 px (same table as `trackingFor`), the text face opens slightly below 40 px. Tighter whenever larger.

## Face choice and exact fitting

`applyTypeSystem(theme, 'ios')` puts Inter Display first in `theme.fonts.display` (hero, number, figure, title, stat). Width tables follow:
`metricsForTheme(theme, weight, family)` returns the Display table for such themes, the Inter table for every other theme (identical to `metricsForWeight`).
`RevealText`, `NumberText`, `NumberToWord` and `KineticText` use it. `bestFace(text, weight)` reports whether Display is not wider than Inter for a string (a unit test holds it for the sample strings).

## Number styles

`numberStyle(theme, 'numberTabular' | 'numberGradient' | 'numberOutline', {role?, scale?})`: tabular hero numerals with size-based tracking; the gradient fades the pack accent text colour toward primary text (clipped to the glyphs); the outline is a hairline stroke (2.2 % of the size) in the accent text colour. `color` stays the accent text colour, so contrast audits read a real colour.

## Rounded role

`roundedStyle(theme, 'roundedBadge' | 'roundedTimer')` uses Nunito (600 / 700) for badges and timers only. `timerText(seconds)` gives mm:ss; `roundedTextWidth(text, fontSize, weight, trackingEm)` reserves a fixed box (every digit counts as the widest digit) because Nunito has no `tnum`.

## Kinetic variants

`<KineticText variant="trackingSettle" | "baselineCascade" text frame start .../>`, next to LineMaskReveal, NumberToWord and EmphasisScale.
`trackingSettle`: tracking closes from +0.09 em to the optical value while the line fades in. `baselineCascade`: words rise through a mask, one gap apart.
Lines and size come from `fitKinetic` at the widest tracking the animation reaches; long strings shrink toward half the size and never overflow.

## Selecting by name

All names are registered as `textStyle` (src/kit/project/registries/type.ts); `textStyleByName(theme, name)` resolves styles, kinetic names return undefined (render with `KineticText`). Unknown names fail `kit:project-check`:
`video.project.json: scenes[0].props.textStyle: unknown text style "x" (valid: largeTitle, ...)`.
Validators: `validateTypeSystem`, `validateTextStyleName`, `validateKineticSpec` (`file: path: message`, `formatTypeIssue`).

## Checks

`tests/kit/typeSystem.test.ts` (scale, tracking monotonic, tables, fonts and licenses, fit of long strings, endpoints, validators); CI font check runs the demo and fails on a fallback face; matrix suite `typesystem` runs contrast, safe-area and motion audits on both shapes; token lint covers `src/kit/type`.
