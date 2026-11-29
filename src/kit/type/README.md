# type: iOS type system (opt-in)

Docs: [docs/type-system.md](../../../docs/type-system.md). Fonts: [docs/fonts.md](../../../docs/fonts.md).

| Export | What |
|---|---|
| `iosTextStyle`, `IOS_TEXT_STYLES`, `iosTracking` | largeTitle ... caption scaled for video, tracking by optical size |
| `applyTypeSystem(theme, 'ios')` | Inter Display for display roles; undefined returns the same theme |
| `numberStyle` | tabular / gradient / outline numerals in the pack accent |
| `roundedStyle`, `timerText`, `roundedTextWidth` | Nunito badge and timer role |
| `KineticText` (`trackingSettle`, `baselineCascade`), `fitKinetic` | two kinetic variants, fit at the widest tracking |
| `textStyleByName`, `validateTypeSystem`, `validateTextStyleName`, `validateKineticSpec` | JSON selection and validators |

Demo: `Kit-TypeSystem-Demo[-Vertical]` (`entry.tsx`).
