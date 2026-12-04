# kit/reveal

Deterministic reveal-card stack for ranked and stat scenes. Times are seconds; all motion uses iOS springs and all
colours, radii and spacing come from the passed `Theme`. The stack is opt-in in scenes (`stack: true`), so existing
list, hero and rail layouts stay unchanged.

```tsx
<RevealStack
  frame={frame}
  theme={theme}
  items={[{id: 'a', content: <RankCard ... />}, {id: 'b', content: <RankCard ... />}]}
  currentIndex={1}
  revealTimes={[1.2, 3.1]}
  width={1120}
  height={620}
  orientation="stack"
  variation="alternate"
/>
```

| Export | Purpose |
| --- | --- |
| `<RevealStack>` | Items stack behind the active one with per-depth scale, y-offset and opacity falloff. New cards slam in on a spring; the previous card springs back one depth. `width`/`height` are canvas px. |
| `<RankCard>` | Slot card: `rank`, optional `monogram` (`MonogramTile` with an optional theme-tint border), `title`, `heroNumber` and `children` for extras such as a mini `SegmentBar`. |
| `revealStackGeometry` | Pure per-depth geometry. `stack` is landscape; `topRail` and `bottomRail` are readable vertical rail variants. |
| `revealStackState` | Pure per-frame state from `currentIndex`, per-reveal seconds and a `variation` option. Newer cards always paint above older cards, and rapid reveals preserve unfinished entry springs. |
| `revealStackCurrentIndex` | Selects the last reveal whose time has passed, or `-1` before the first reveal. Clamp to `0` when passing to `RevealStack`; the first card remains transparent until its reveal. |
| `revealStackVariation` | Resolves alternating callout entry side and camera push direction (`none`, `alternate`, `left`, `right`). |
| `validateRevealStackOptions` | Validates JSON-friendly scene options before rendering. |

`RankingSceneData` and `StatSceneData` accept `stack?: boolean` and optional `stackOptions`
(`maxVisibleDepth`, `orientation`, `variation`, and spring responses). `stack` defaults to `false`.
The countdown ranking form keeps its `CountdownRail` when `rail: true`. Stat stacks the optional `from`
value behind the current value; without `from` it is a single slam-in card.

Demo: `Kit-RevealStack-Demo`, `Kit-RevealStack-Demo-Vertical` (`src/kit/reveal/entry.tsx`).

`maxVisibleDepth` counts the active card: `3` means one active card and at most two previous cards.
Stat scenes advance the active index at each reveal, so `FROM` enters first and `NOW` is not mounted early.
Direct `revealStackState` calls also validate orientation, variation and positive finite spring responses.
Regression tests cover paint order, rapid reveal continuity, seconds at 24/30/60 fps, both phone rails and stat timing.
