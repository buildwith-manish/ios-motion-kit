# kit/host — host reaction template

A recurring "host" character moment for videos. A figure (cutout or card) of the host rises in calm; on a beat (for example a big number landing) the expression changes quickly to a second expression by a short **dissolve** (never a hard cut), he holds, then slides out. The motion is identical in every video (the channel signature). Only the content changes per video: expression pair, side, intensity, outfit, beat time. Video-agnostic: no channel names, no hard-coded asset paths outside the demo.

```tsx
import {HostReaction} from '../kit/host';

<HostReaction beats={host.beats} library={host.library} presentation="card" theme={theme} />
```

## Props

`<HostReaction beats library presentation theme muteAudio />`

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `beats` | `HostBeat[]` | – | One entry per reaction. Beats may not overlap: two beats closer than 1.55 s apart throw a clear error. |
| `library` | `HostLibrary` | – | `outfit -> expression -> src`. |
| `presentation` | `'cutout' \| 'card'` | – | `card`: image clipped in a rounded Glass card with a hairline border (works with raw uncut images). `cutout`: transparent PNG, hairline edge and layered soft shadow, no card. Same motion for both. |
| `theme` | `Theme` | context | Colours, glass and shadows come from the theme. |
| `muteAudio` | `boolean` | `false` | Disables the derived sound cues. |
| `depth` | `boolean` | `false` | Opt-in camera feel: CameraRig slow push-in plus DepthLayers parallax (see Depth stage). Off = output unchanged. |
| `behind` | `ReactNode` | – | Content on a layer behind the figure, normally the big number (see Depth stage). |

`HostBeat`:

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `at` | `number` (s) | – | The beat. Entry starts at `at - 0.50`; the dissolve runs `at` to `at + 0.10`. |
| `from` | `Expression` | `'calm'` | Shown on entry. |
| `to` | `Expression` | – | Dissolved to on the beat. |
| `side` | `'left' \| 'right'` | `'right'` | Figure sits 80 px (token) from that side, bottom-anchored, about 38% of canvas height. |
| `intensity` | `0..1` | `1` | Scales entry travel, scale kick, push-in and tilt. **Never timing.** |
| `outfit` | `string` | first key of the library | |

Exports: `hostTimeline(beat)` (pure data of the table below), `HOST_TOTAL_SECONDS = 1.55`, `hostState(beat, t, fps)`, `validateBeats(beats)`, `hostCues(beats)`, `pickExpression(story, avoid?)`.

## Timing (seconds relative to t0 = at - 0.50; same at 30 and 60 fps)

| Seconds | Phase |
| --- | --- |
| 0.00 - 0.35 | Rise in on a spring (`SPRING.SNAPPY`, bounce <= 0.10) from 120-160 px below rest (x intensity), scale 0.92 -> 1.0, tilt -3 deg -> 0; `from` expression shown |
| 0.35 - 0.50 | Hold |
| 0.50 - 0.60 | Dissolve `from` -> `to`: crossfade of two images in exactly the same box, plus 1-1.5% scale kick (x intensity). No hard cut |
| 0.60 - 1.30 | Hold with a slow 2% push-in (ease-out) (x intensity) |
| 1.30 - 1.55 | Exit: slide down and fade, faster than the entry |

Rules: springs and ease-out only, never linear. No glow, flash, ripple, shake or zoom-punch. Motion blur only on fast entry/exit travel via `gatedTravelBlur`, cap 8 px, zero below 1 px/frame. Both images share one absolutely positioned box (`objectFit: contain`, same size); if the source sizes differ, a dev warning is logged and both are still fitted to the same box.

Sound is derived from the timeline, never hand-placed: soft `pop` at entry start, quiet low `impact-soft` under a `tick` at the dissolve, `slide` or `whoosh-soft` at exit start. Max 3 simultaneous, no identical file within 120 ms.

## Depth stage (opt-in: `depth`, `behind`)
Default off, so existing demos are unchanged. With `depth`, the figure (near layer, depth 0.85) and `behind` (far layer, depth 0.15) sit in a `CameraRig` + `DepthLayers`: one slow ease-out push-in from the first beat's start to the last beat's end (3% scale, small drift toward the first beat's side, anchored at the canvas bottom), held after. Because the layers sit at different depths the figure moves a little differently from what is behind it. The beat timing table above is untouched. Without `depth`, `behind` is placed the same way but with no camera motion.
`behind` placement (pure, `hostBehindBox`; all numbers in `tokens.ts`, `behind*`, `camera*`, `cutoutShoulder*`, `cutoutHead*`): on a wide canvas the number sits beside the figure, flush toward it, with its lower inner corner tucked behind the shoulder; the inner end stops short of the head so digits stay readable. On a narrow canvas (vertical, the figure fills the width and the neck would cover the middle digits) there is no overlap: the number sits just above the head. If the overlap ever hides digits, tune `behindOverlapX` / `behindOverlapY` in `tokens.ts`. Shoulder and head insets are measured on the 898x900 blazer-cutout PNGs; another cutout needs its own values. The layout uses the first beat's side.
Example: `<HostReaction depth behind={<NumberText ... />} presentation="cutout" ... />`

## Using it in a video repo

Library: `public/host/<outfit>/<expression>.png`, one folder per outfit, every image the same size and aligned on the same canvas.

```
public/host/blazer/calm.png
public/host/blazer/stunned.png
public/host/blazer/worried.png
```

A `host` config per video:

```ts
import {staticFile} from 'remotion';
import type {HostBeat, HostLibrary} from '../kit/host';
import {pickExpression} from '../kit/host';

export const host: {library: HostLibrary; beats: HostBeat[]} = {
  library: {
    blazer: {
      calm: staticFile('host/blazer/calm.png'),
      stunned: staticFile('host/blazer/stunned.png'),
      worried: staticFile('host/blazer/worried.png'),
    },
  },
  beats: [
    {at: 4.2, to: pickExpression('gap-loss')},                              // calm -> stunned, right
    {at: 9.0, to: pickExpression('cost-bigger-than-expected'), side: 'left', intensity: 0.5},
    {at: 15.5, from: 'worried', to: pickExpression('gap-loss', 'worried')}, // never repeats the previous face
  ],
};
```

## Making new expressions

**RULE: always generate each new expression by editing the ORIGINAL calm base image of that outfit, never the previous expression.** This keeps alignment and stops identity drift.

Image prompt template (attach the calm base image):

```
Edit the attached image. Change ONLY his facial expression. Keep everything else identical: same man, same hair, beard and outfit, same lighting, same framing, head position and size, same background. New expression: {EXPRESSION}. Make it read clearly at small size and look natural, not cartoonish. No text, no extra objects. Do not move or resize his head or shoulders.
```

Check every new image against the calm one (same canvas size, head and shoulders in the same place) before adding it to the library.

## Story to expression

`pickExpression(story, avoid?)`. `calm` is returned only for `other`. If the mapped expression equals `avoid`, the fallback is returned instead.

| Story | Expression | Fallback if `avoid` equals it |
| --- | --- | --- |
| `gap-loss` | `stunned` | `worried` |
| `cost-bigger-than-expected` | `worried` | `stunned` |
| `surprise-winner` | `impressed` | `smug` |
| `twist` | `puzzled` | `sceptical` |
| `good-news` | `relieved` | `impressed` |
| `too-good-claim` | `sceptical` | `puzzled` |
| `win-lap` | `smug` | `impressed` |
| `other` | `calm` | `calm` (nothing else fits) |

## Disclosure

Photorealistic AI-generated characters need YouTube's **altered / synthetic content disclosure** at upload.

## Demo

`Kit-HostReaction-Demo` (1920x1080 at 60 fps) and `Kit-HostReaction-Demo-Vertical` (1080x1920 at 30 fps): a number rolls up to $316 and the host reacts, twice (second beat on the left at intensity 0.5). Demo images live in `public/kit/demo/host/blazer/`.
