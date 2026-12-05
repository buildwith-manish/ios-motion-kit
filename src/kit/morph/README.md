# kit/morph

Shared elements link across adjacent scenes when their `morph.id` values match. Scene times and transition times use
seconds; component `frame` props use frames.

| Export | Purpose | Time-driven props |
| --- | --- | --- |
| `sharedElement({from, to, frame, fps, start, duration, spring?})` | Pure rect, position and radius interpolation for a matched element. | `frame`, `fps`, `start`, `duration` |
| `<MorphScene>` | Positions one shared element over its scene transition. | `frame`, `fps`, `start`, `duration` |
| `numberToBarState(t, start, {fromRect, toRect, response?, bounce?, initialVelocity?})` | Pure spring state for a number box that becomes a bar segment; preserves continuity when given the current velocity. | `t`, `start` in seconds |
| `<NumberToBar>` | Theme-filled number-to-segment morph using one positioned box and child opacity/scale. | `frame`, `start` in seconds |

`NumberToBar` uses `tone="accent"` by default. Its final rectangle is exactly `toRect`; the number fades and scales down
over the first 40% of the spring while the fill rises from the start. Use `initialVelocity` when retargeting an in-flight
move.

Scene morphs keep the rectangle transition by default. Set `kind: 'numberToBar'` on the matching scene pair to opt in:

```ts
const scenes: SceneDefinition[] = [
  {id: 'number', type: 'hook', duration: 3, title: 'The measure',
    morph: {id: 'measure', kind: 'numberToBar', fromRect: numberRect, toRect: numberRect}},
  {id: 'bar', type: 'hook', duration: 3, title: 'The segment',
    morph: {id: 'measure', kind: 'numberToBar', fromRect: segmentRect, toRect: segmentRect}},
];
```

`Kit-Morph-Demo` shows the number landing on `budgetBarHeroRect`. The pure motion and scene-link tests are in
`tests/kit/numberToBar.test.ts`.
