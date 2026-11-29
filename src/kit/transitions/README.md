# kit/transitions

Scene-to-scene transitions as pure functions of a frame number. `<TransitionScene>` takes an outgoing and an incoming
scene, a start time and a duration in **seconds**, and renders one of ten transitions (six classic, four personality transitions, see below). Progress comes from an iOS spring
(or `iosEase`), renormalised so it lands on exactly 1; the outgoing scene is unmounted at `start + duration`.

```tsx
import {TransitionScene, createTheme, CANVAS} from '../kit';

const theme = createTheme({canvas: CANVAS.landscape60}); // or CANVAS.vertical60, CANVAS.landscape30, ...
export const Cut: React.FC<{frame: number}> = ({frame}) => (
  <TransitionScene frame={frame} theme={theme} kind="push" direction="left" start={1.2} duration={0.8}
    response={0.7} motionBlur outgoing={<SceneA />} incoming={<SceneB />} />
);
// Inside a Remotion composition, pass useCurrentFrame() (or use useTransitionProgress for a bare progress value).
```

| Kind | What it does | Options (`options={{kind: {...}}}`) |
| --- | --- | --- |
| `push` | Incoming pushes outgoing; outgoing moves 30% as far and dims | `parallax` 0.3, `dim` 0.25 |
| `blurDissolve` | Incoming fades in over outgoing, blur ramp (max 16px), tiny scale difference | `maxBlur` 16, `scaleDelta` 0.02 |
| `sheet` | Incoming rises like an iOS sheet; outgoing scales to 0.94 and dims | `outgoingScale` 0.94, `dim` 0.3, `radius` (theme xxl) |
| `zoomThrough` | Outgoing zooms in and fades; incoming settles 1.06 -> 1 | `outgoingScale` 1.4, `incomingFrom` 1.06, `maxBlur` 6 |
| `matchedGeometry` | `<MatchedElement id>` morphs between its two rects (position, size, radius) on the spring; the rest cross-fades | `maxBlur` 6 |
| `wipeMask` | Soft-edged directional mask reveal | `softness` 0.3 |

`<TransitionScene>` props: `frame`, `theme` (canvas, backdrop = `colors.background.deep`, `fonts.body`, sheet radius = `radius(theme, 'xxl')`), `kind`, `start` (s), `duration` (s), `outgoing`, `incoming`, `direction`
(`left|right|up|down`, content-travel direction; defaults per kind), `response` (spring response in s, default
0.95 x duration), `curve` (`'spring'|'ease'`), `motionBlur` (`true` or `{shutter, cap}`, default off), `options`.

Other exports: `transitionProgress`, `getTransition` + the six effect factories (pure `(p, ctx) => layers`),
`TransitionLayer`, `MotionBlur` / `motionBlurLength`, `MatchedElement` / `MatchedOverlay` / `lerpRect`,
`useTransitionProgress` (thin hook), `auditTransition` (rule checker, see below).

## Rules this kit enforces
- Outgoing opacity is exactly 0 and the outgoing scene is unmounted by the end; `auditTransition` checks it at 30/60 fps, landscape and vertical.
- No frame has both layers at ~half opacity while both are static (incoming draws over a still-opaque outgoing, or one layer is masked).
- Full-layer blur is capped at 20px. Directional motion blur wraps only the moving layer and only above 1 px/frame; it samples along the
  supplied `(vx, vy)` path vector rather than applying separate x/y Gaussian sigmas.
- Scenes should paint their own background. `theme.colors.background.deep` shows only where a scene is transparent or has scaled away from the edges (sheet, zoomThrough).

## matchedGeometry notes
Render the same `<MatchedElement id rect>` in both scenes. While the transition runs, each registers its rect + children
and the overlay draws one morphing copy; content is fitted uniformly into the morphing box, so matching elements with a
similar aspect ratio look best. Registration happens during render and relies on both scenes rendering before the overlay
in the same pass (true for plain React; a memoized scene that skips rendering would not register).

Demo: `Kit-Transitions-Demo`, `-Vertical`, `-30fps` in `src/kit/demo/` (`npx remotion studio src/kit/demo/entry.tsx`). Stills: `docs/previews/kit/transitions-*.jpg` (`scripts/kit-stills.mjs`). Check: `node scripts/kit-audit.mjs`.

## Personality transitions, calm tier, defaults (visual-flex P5)

| Kind | Personality | What it does | Options (`options={{kind: {...}}}`) |
| --- | --- | --- | --- |
| `fadeThroughColor` | calm | Outgoing fades into a flat theme-colour wash, incoming fades in out of it; never two half-opaque scenes | `color` `'deep'\|'base'\|'lift'\|'accent'` (default `deep`, a theme token), `hold` 0.1 |
| `cardFlip` | decisive | The scene turns edge-on (0 -> 90 deg), the next turns in (90 -> 0). left/right flip around y, up/down around x. Marked `data-kit-effect="3d"` | `perspective` 1.5 (x canvas width), `dim` 0.35 |
| `numberMorph` | precise | Scenes roll past each other like odometer digits. A `<MatchedElement id number={{value, render}}>` present in both scenes morphs its rect and **counts** its value (tabular figures come from your `render`) | `drift` 0.04 (x height), `maxBlur` 4 |
| `slideParallax` | punchy | Incoming slides at full speed over an outgoing scene that recedes at half speed, shrinks to 0.96 and dims | `parallax` 0.5, `dim` 0.35, `outgoingScale` 0.96 |

Default directions: fadeThroughColor and slideParallax `left`, cardFlip `left`, numberMorph `up`.

**Select by name in JSON** (checked by `kit:project-check` against the registry, which lists the valid names):

```json
{"id": "s2", "type": "stat", "duration": 4, "transition": "cardFlip", "camera": "slowPush", "motionTier": "calm", "props": {"label": "Rent", "value": 1800}}
```

`transition` also accepts the old object form (`{"kind": "push", "duration": 0.6}`) and `false` (cut). In code the same fields are
`SceneDefinition.transition` (name | object | false), `cameraMove` and `motionTier`.

**Default transition per pack.** Order: scene `transition` > `<SceneSequence transitionKind>` > the style pack's motion personality
(`defaultTransitionFor`) > `blurDissolve`. `calm` -> `fadeThroughColor`, `punchy` -> `slideParallax`, `normal` (and every old look) -> `blurDissolve`, so existing videos do not change.

**Calm tier** (`motionTier: 'calm'` on a scene, `<SceneSequence motionTier>`, or automatically for `calm` packs such as `money`):
kinds with big travel, zoom, wipe or 3D rotation are swapped for a gentler one (`CALM_SUBSTITUTE`: push -> slideParallax, sheet / zoomThrough / wipeMask -> blurDissolve,
cardFlip -> fadeThroughColor); slideParallax then travels 16% of the canvas while fading in, numberMorph drifts and blurs half as much; camera moves use half amplitude.
Normal tier changes nothing. `auditTransition({..., tier: 'calm'})` checks the transition that tier really draws.

**Budgets.** One effect at a time per layer: cardFlip is `3d`, slideParallax and parallaxDrift are `parallax`, rackFocus and numberMorph are `blur`. A transition plus a scene camera move is 2 effects, the scene budget limit. No new transition adds glow, confetti or a third effect.

Demo: `Kit-Motion-Demo[-Vertical]` (all four transitions, three camera moves, calm tier) and `Kit-Motion-Number[-Vertical]` (counting figure) in `src/kit/transitions/MotionDemo.tsx`, entry `src/kit/transitions/motionEntry.tsx`.
Tests: `tests/kit/motionPack.test.ts` (audit of every kind x tier x canvas x fps, camera plans, registry, project-check errors).
