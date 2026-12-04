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
| `revealStackState` | Pure per-frame state from `currentIndex`, per-reveal seconds and a `variation` option. |
| `revealStackVariation` | Resolves alternating callout entry side and camera push direction (`none`, `alternate`, `left`, `right`). |
| `validateRevealStackOptions` | Validates JSON-friendly scene options before rendering. |

`RankingSceneData` and `StatSceneData` accept `stack?: boolean` and optional `stackOptions`
(`maxVisibleDepth`, `orientation`, `variation`, and spring responses). `stack` defaults to `false`.
The countdown ranking form keeps its `CountdownRail` when `rail: true`. Stat stacks the optional `from`
value behind the current value; without `from` it is a single slam-in card.

Demo: `Kit-RevealStack-Demo`, `Kit-RevealStack-Demo-Vertical` (`src/kit/reveal/entry.tsx`).
