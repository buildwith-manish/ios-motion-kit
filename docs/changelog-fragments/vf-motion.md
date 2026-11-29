### visual-flex-motion-v1 (P5): transitions and camera

- Four new transitions with their own personality: `fadeThroughColor` (calm), `cardFlip` (decisive), `numberMorph` (precise, counting shared figures through `<MatchedElement number>`), `slideParallax` (punchy). Pure layer functions, audited at 30/60 fps, landscape and vertical.
- Each style pack's motion personality sets the default transition (calm -> fadeThroughColor, punchy -> slideParallax, normal and the old looks -> blurDissolve, unchanged). Scenes override with `transition`.
- Three named camera moves on top of the camera rig: `slowPush`, `parallaxDrift`, `rackFocus` (scene option `cameraMove`, JSON `camera`).
- Calm tier (`motionTier: 'calm'`, automatic for calm packs): large-travel transitions are swapped for gentler ones and camera moves use half amplitude.
- `transition` now also accepts a plain name string; unknown transition / camera / tier values fail `kit:project-check` listing the valid values. Registry: `src/kit/project/registries/motion.ts`.
- Demos: `Kit-Motion-Demo[-Vertical]`, `Kit-Motion-Number[-Vertical]` (suites `motion`, `motion-number`).

Migrating: nothing to do. Defaults and old looks are unchanged; opt in with `"transition": "cardFlip"`, `"camera": "slowPush"`, `"motionTier": "calm"`. Custom code that switches over `TransitionKind` must handle the four new kinds.
