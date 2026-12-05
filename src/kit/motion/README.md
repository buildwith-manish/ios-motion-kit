# kit/motion — iOS motion primitives

Pure, seconds-based, fps-parametric versions of the Video 4 motion helpers (moved from `src/video4/motion4.ts`, which now re-exports frame-based adapters). No Remotion hooks.

```ts
import {enter, enterStyle, SPRING, SPRING_PRESETS, iosSpring, gatedTravelBlur} from '../kit';

const t = frame / fps;                       // seconds
const s = enter(t, 1.2, SPRING.SNAPPY, fps); // fade + rise + scale + blur on an iOS spring
const style = enterStyle(s);                 // opacity / transform / per-element blur (max 8px)
const blurLen = gatedTravelBlur(s.vy, fps);  // 0 unless the element moves faster than 1px/frame
const hero = iosSpring(t - 1, SPRING_PRESETS.hero.response, {bounce: SPRING_PRESETS.hero.bounce});
```

| Export | What it does |
| --- | --- |
| `iosSpring(t, response, {bounce?})` | Critically damped by default; optional underdamped overshoot with `bounce` 0..0.4. `bounce: 0` is identical to the legacy curve; `0.15` overshoots about 4.6%, while the `0.4` maximum overshoots about 52.7%. |
| `impactAt(t, at, opts?)` | Seconds-based damped punch `{scale, x, y}`; amplitude and scale are capped at 1 and 1.5%, translation at 3 px. A seed fixes the shake phase. |
| `<Impact frame fps at ...opts>` | Transform-only wrapper; `enabled={false}` or `motionTier="calm"` disables it. No CSS filter is added. |
| `SPRING` | `SNAPPY` 0.4, `SMOOTH` 0.5, `GENTLE` 0.7 (seconds). |
| `SPRING_PRESETS.hero` | `{response: 0.8, bounce: 0.15}` for large, restrained hits. |
| `iosEase`, `cubicBezier(x1,y1,x2,y2)` | iOS ease curve; generic CSS-style bezier. |
| `enter(t, start, response?, fps?)`, `leave(...)` | `EnterState` `{opacity, y, scale, blur, vy}`. `vy` is px per frame. |
| `enterStyle(state)` | State to an inline style patch. |
| `idleDrift`, `heartbeat`, `microEvent` | Ambient signals; time and periods in seconds. |
| `travelBlur(pxPerFrame, fps?)`, `gatedTravelBlur` | Directional-blur length; the gated one returns 0 at 1px/frame or slower. |
| `blurFromVelocity(prev, cur, {max, shutter, minSpeed})` | Pure blur vector `{dx, dy, length}` from two consecutive positions (number or `{x, y}`, px). 0 at <= 1 px/frame, `speed x shutter`, capped at `max` (default 14, hard 20). Feeds `<MotionBlur>` (transitions); opt-in `motionBlur` on `TransitionScene` and `CameraRig`, default off. Demo: Kit-MotionBlur-Demo. |
| `staggerDelay(i, gapSeconds?)` | Delay for the i-th item in a group, in seconds. |
| `secondsToFrames`, `framesToSeconds` | Conversions at a given fps. |
| `enterStack(n, {start, stagger})`, `emphasize(at)`, `exit(at)`, `handoff(from, to)` | Choreography presets (choreo.ts): `{start, progress(time)}` items in seconds. |
| `springWithVelocity(v0, opts)`, `sampleSpring(m, t)`, `retarget(m, t, to?)` | Spring that keeps velocity; retargeting is continuous in position and velocity. |

Scene templates `stat` and `ranking` accept `choreo: true` (default off) to stagger their elements with `enterStack`.
The `hook`, `stat` and `valueChange` scenes accept optional `impactAt` seconds from scene start; calm motion disables the punch.

## Per-element phase (loops)

`idleDrift`, `heartbeat` and `microEvent` all start at phase 0, so a group moves in lockstep. `phaseOffset(index, periodSeconds, count?)` gives each element its own shift (even spread with `count`, golden-ratio spread without), and `idleDriftAt`, `heartbeatAt`, `microEventAt` apply it: `heartbeatAt(t, i, 2, 0.015, items.length)`. The offset only shifts time, so the functions stay periodic; keep the clip length a whole number of every period (`loopLengthCheck` in `qa`).
