# Prompt: studio-grade Shorts end cards for `ios-motion-kit`

Paste everything below into a Claude Code session on `buildwith-manish/ios-motion-kit` (branch `main`). Attach `buildwith-manish/PayRanked-video3` as a second repo, or copy its `EndCard.tsx` (branch `video-3-shorts`, path `src/video2/short/EndCard.tsx`) into `docs/reference/payranked-EndCard.tsx` first. Read it before designing: it is the content and layout source. If neither is possible, work from the content section below and say so in your final reply.

---

## 1. Goal

Add a reusable, video-agnostic Shorts end-card module at `src/kit/shorts/`. It replaces the current PayRanked end cards (YouTube "Related video" tap, Facebook comment-and-pinned-link tap, Instagram bio-link tap) with the same format and the same 4 s length, rebuilt with premium, Apple-grade motion and finish.

Video repos consume the kit as a git submodule (`src/kit-vendor/`, import `ios-motion-kit`). Nothing here may be PayRanked-specific: no channel names, titles, thumbnails or `staticFile` paths baked in.

## 2. Design intent (read twice)

The viewer must **feel** quality, not **see** "iOS".

- Do NOT draw iOS interface: no status bar, Dynamic Island, home indicator, Control Center look, iOS switches, SF Symbols, Apple icons, system wallpapers, or iOS-blue default buttons.
- DO borrow the *qualities* behind Apple's work: restraint, depth, soft light, physical motion, generous spacing, one hero per moment, and nothing moving without a reason.
- The platform demos (YouTube pill, Facebook comments, Instagram bio and link page) are simplified, neutral recreations: plain shapes, no logos, so the viewer understands what to tap on the real platform.
- A pro motion designer should find nothing decorative. If an element does not help the viewer understand "tap here, the video opens", remove it.

## 3. Repo rules (follow)

- Read `CLAUDE.md` first. Work on `main`, additive changes only, never force-push. Use grep and `sed -n` ranges; do not explore the whole repo.
- Do not run `tsc` / `npm run typecheck` locally (CI does). Locally run `npx vitest run <file>`, `npm run kit:sizeguard`, `npm run kit:token-lint`, `npm run kit:contrast`, `npm run kit:ios-check -- --static-only`.
- Remotion 4.0.548, React 18.3.1, TypeScript strict, no new dependencies.
- No raw hex or raw px in visual files. Raw numbers live only in `src/kit/shorts/tokens.ts`; colours come from the theme / style pack (`themeFromPack`, default `midnight`; accept `theme` as a prop).
- Pure, seconds-based, fps-parametric timing. Small commits to `main`, push, update `CHANGELOG.md`. No secrets or tokens in commits.

## 4. Reuse kit parts

`motion` (`iosSpring`, `SPRING`, `SPRING_PRESETS`, `enter`/`leave`, `enterStack`, `retarget`, `springWithVelocity`, `gatedTravelBlur`, `blurFromVelocity`), `morph` (`sharedElement`), `glass` (`Glass` tiers, `liquid`), `ui` (`Sheet`, `Pill`, `ListGroup`, `Button`), `tokens/elevation` (layered shadows), `text` (`RevealText`, `LineMaskReveal`), `background`, `finish` (dither against banding), `camera` (`CameraRig`, `DepthLayers`), `audio` (`CueTrack`, ducking), `qa` (safe area, contrast, motion audit).

## 5. File layout

```
src/kit/shorts/
  README.md  index.ts  tokens.ts  config.ts  timing.ts  cues.ts
  EndCard.tsx  YouTubeEndCard.tsx  FacebookEndCard.tsx  InstagramEndCard.tsx
  parts/  TouchPoint, PhonePanel, ThumbnailCard, HeadlineWords, LoopFade, Depth
  entry.tsx   -> Kit-ShortsEndCard-Youtube / -Facebook / -Instagram (1080x1920, 30 and 60 fps)
tests/kit/shortsTiming.test.ts   tests/kit/shortsMotion.test.ts
```

Export from `src/kit/index.ts`, register the three demo comps in `src/Root.tsx`, add a line to the `CLAUDE.md` directory map.

## 6. Props (everything placeholder comes in as props)

```ts
EndCardConfig {
  headline: Array<string | {hero: string}>      // ['Full','ranking','+',{hero:'#1'}]
  channelHandle: string; pageName: string
  avatarSrc: string; thumbnailSrc: string        // passed by the video repo via staticFile
  longVideoTitle: string; durationLabel: string  // title is cut with an ellipsis like the real button
  facebook:  { pinnedLabel: string; linkText: string }
  instagram: { handle: string; name: string; bioLines: string[]; linkText: string;
               linkRows: [string, string]; pageTitle: string; tagline: string;
               chip: string; subscribeLabel: string }
}
<ShortEndCard variant="youtube"|"facebook"|"instagram" config theme durationSeconds={4} loopTo muteAudio />
```

Also export `SHORT_END_SECONDS`, `shortEndFrames(fps)`, `endCardCues(variant, config)`. `loopTo` is the colour of the Short's first frame so the last frames fade into it for a clean loop.

## 7. Content per variant (same as the current cards)

Canvas 1080x1920, safe zone x 60-1020, y 220-1500. Headline on top, device-less content panel below (about 880 wide).

1. **YouTube.** Channel row (avatar, handle, Subscribe) and under it a dark pill with a play triangle and the long-video title (the "Related video" button). A touch point taps the pill; the pill becomes the 16:9 thumbnail with a play badge and duration chip.
2. **Facebook.** Page row (avatar, name, Follow) and a "Write a comment..." bar. Tap 1 opens the comments sheet with the pinned comment (label, text, link in the accent colour). Tap 2 on the link; the link becomes the thumbnail, with a caption row (avatar + title).
3. **Instagram.** Profile (avatar, handle, name, two buttons, bio lines, bio link, no post or follower counts). Tap 1 on the bio link opens the Links list as a sheet with two rows. Tap 2 on the second row opens an in-app page (close button, page title): brand block, chip, tagline, subscribe button, "Latest video" card (thumbnail, "Newest" badge, title). The page scrolls to the newest video.

## 8. Visual spec (values go in `tokens.ts`, expressed at 1080 wide)

- **Palette.** One neutral surface family (near-black panel, two raised levels) and ONE accent used only for the tapped target and the hero headline word. No second accent, no gradients on UI, no glow.
- **Background.** Kit `background`, deep, very low contrast, slow drift (one full cycle over about 12 s, so it barely moves in 4 s). Add `finish` dither so there is no banding on dark gradients.
- **Material.** Panel = `Glass` sheet tier: translucent, background blur with slight saturation boost, 1 hairline inner highlight on the top edge only, 1 hairline outer border at low opacity. Not frosted-plastic: keep opacity high enough that text contrast passes `kit:contrast`.
- **Shape.** Continuous (squircle-style) corners; one radius family (panel large, card medium, pill full). The thumbnail keeps a small constant radius so the morph reads as one object.
- **Depth.** Three layers only: background, panel, floating target. Use layered `elevation` shadows (a wide soft ambient plus a tight contact shadow). Raise the target 2 to 3 % in scale and shadow as it is touched, never more.
- **Type.** Inter Display for the headline (tight tracking, weight 600-700), Inter for UI (400-600), tabular figures for the duration. Headline hero word 140 px or more, UI labels 40 px or more. Two weights per screen at most. Max two lines of headline.
- **Spacing.** 8 px grid. Panel padding generous (about 40), row height 84 for pills and bars, never cramped. One idea per screen state.
- **Touch point.** 68 px translucent circle, hairline edge, soft shadow that tightens on press. No ripple rings.
- **Thumbnail.** Slight inner vignette (a hairline black overlay gradient at the bottom) so the duration chip and play badge stay readable. Play badge is a plain translucent circle with a triangle.
- **Colour grade.** Finish pass: gentle contrast, no crushed blacks. Faint film-grain-like dither only to kill banding, not as a style.

## 9. Motion spec (studio grade)

Design every move in **seconds**, then verify at 30 and 60 fps. Durations below are targets; stay within about 0.1 s.

**Principles to apply (the checklist a motion designer would use):**
1. **One hero per moment.** At any instant exactly one thing makes the big move; everything else is still or very slow. Never two large moves at once.
2. **Overlap and offset.** Children lag their parent by 40-80 ms (avatar, handle, button in a row; words in the headline; list rows). Nothing in a group starts on the same frame.
3. **Ease with intent.** Enter = critically damped spring (`SPRING.SMOOTH` 0.5 s for panels, `SNAPPY` 0.4 s for small items). Exit = faster than enter (about 60 %). Sheet presentation may use `bounce` up to 0.12; nothing else overshoots more than 4 %.
4. **Velocity continuity.** When a target changes mid-move (touch retargets, sheet hands over to morph) use `retarget` / `springWithVelocity` so position and velocity never jump.
5. **Anticipation, iOS-style.** No cartoon wind-up. Anticipation is the touch point slowing as it approaches the target (ease-out, with a short hover of about 0.15 s), then the press.
6. **Press feedback.** Pressed element dims about 8-12 % and scales to 0.96 in about 0.1 s, then releases on a spring (about 0.3 s). The result (sheet or morph) starts 0.1 s after press start, not before.
7. **Morph = one object.** Pill/link to thumbnail is one shared-element move (position, size, corner radius together on one spring, response about 0.6 s, bounce 0). Inner content cross-fades with a slight delay (title fades out in the first 30 %, thumbnail fades in from 15 % to 60 %). No bounce on landing.
8. **Holds.** After each state change hold at least 0.25 s so the viewer reads it. The end state (thumbnail / latest-video card) holds at least 0.5 s.
9. **Secondary motion, tiny.** The thumbnail drifts 1-2 % (scale and a few px) over the hold; the background drifts slowly. Nothing else floats or pulses.
10. **Motion blur on fast moves only.** `gatedTravelBlur` / `blurFromVelocity`, cap 8 px, zero below 1 px/frame. Sheets and the scroll get it; slow moves get none.
11. **Parallax depth.** On the sheet presentation the content behind dims (to about 70 %) and scales down about 4 % while the sheet rises. Background layer moves at about 20 % of the panel's speed.
12. **Scroll physics (Instagram).** Fast start, long exponential deceleration (rate about 0.998 per ms), tiny rubber-band at the end (about 1.5 % of the travel, settling in about 0.3 s).
13. **Camera.** No push-ins. One shared very slow drift (scale 1.00 to 1.015 over the card) is allowed.
14. **Headline.** Kit `text` reveal: words rise from a mask or fade-rise with soft blur, 60-80 ms stagger, hero word last and 0.1 s slower. No shine sweep, no slam, no flash.
15. **Loop.** Final 0.4 s eases the whole card to `loopTo` (ease-in-out, no overshoot) so the Short loops with no visible cut.

**Timeline (4.0 s; keep as a typed table in `timing.ts` and in the README):**

| Time | YouTube | Facebook | Instagram |
|---|---|---|---|
| 0.00-0.55 | headline words in, panel rises | same | same |
| 0.55-1.30 | channel row, then pill (offset) | page row, then comment bar | profile, bio, link (offset) |
| 1.30-2.10 | touch glides in, hovers 0.15 s | same, to the bar | same, to the bio link |
| 2.10-2.25 | press, release | press, release | press, release |
| 2.25-3.05 | pill morphs to thumbnail | comments sheet up (2.25-2.80); touch to link; press about 2.9; link morphs (to 3.35) | Links sheet up; press row 2 about 2.85; page opens (to 3.1) |
| 3.05-3.60 | thumbnail settles, chip in | settles, caption in | page scrolls to newest video |
| 3.60-4.00 | loop fade | loop fade | loop fade |

If Facebook or Instagram feels cramped, steal time from the 0.55-1.30 block, never from holds. Total stays 4.0 s.

## 10. Sound design

Cues derive from the timeline (never hand-placed frames): soft `pop` as the pill/bar/link appears (low gain), `tap` at each press (add a quiet low thump layer by overlapping `impact-soft` at low gain), `slide` when a sheet rises, `whoosh-soft` at the morph start, `swipe` at the Instagram scroll, a tiny `chime-success` or `pop` at settle. Max 3 simultaneous, no identical file within 120 ms, ducked under music via kit ducking, SFX peak below the voice. Expose `endCardCues(variant, config)` for callers who mix themselves; `muteAudio` disables them.

## 11. Tests and checks

- `shortsTiming.test.ts`: per variant, press before result, morph ends before the loop fade, every cue in 0..4 s, total = `SHORT_END_SECONDS`, identical seconds at 30 and 60 fps, hold after each state is at least 0.25 s, final hold at least 0.5 s.
- `shortsMotion.test.ts`: sample each motion at 60 fps and assert no overshoot above 4 % (sheet: 12 %), no velocity discontinuity at hand-offs (retarget), morph start and end rects match the source and target rects exactly, blur is 0 below 1 px/frame.
- Locally: `kit:sizeguard`, `kit:token-lint`, `kit:contrast`, `kit:ios-check -- --static-only` all pass.
- CI (add the three comps like other `Kit-*-Demo` comps): safe-area check, contrast check, `scripts/kit_motion_audit.mjs`, banding check on the background. Output stills at 0.6, 1.4, 2.2, 2.6, 3.2, 3.8 s.

## 12. How a video repo uses it (README and `docs/how-to-build-a-video.md`)

```tsx
import {ShortEndCard, SHORT_END_SECONDS} from 'ios-motion-kit';
<ShortEndCard variant="youtube" config={{...}} loopTo={theme.canvas} />
```

The video repo keeps its own assets and passes them in; it copies `src/kit-vendor/public/kit/` into `public/kit/` for the sounds (README step 3). It renders the 4 s card once per variant and reuses it for every Short.

## 13. Deliverables

1. Module, tests, README (with the timing table and the design rules above), CHANGELOG entry, `Root.tsx` registration, `CLAUDE.md` map line, all pushed to `main`.
2. Final reply: what was added; the stills to check by eye (comp id + time); what was NOT verified (anything visual or audible); the import line for a video repo.

## 14. Do not

- Do not copy PayRanked colours, names, titles or the thumbnail into the kit.
- Do not edit existing kit modules except the additive index export, `Root.tsx`, `CLAUDE.md`, `CHANGELOG.md`.
- Do not use platform or Apple logo files; use plain neutral marks.
- Do not add flash, glow, ripple rings, confetti, shine sweeps, slam or bounce-style easing, or camera push-ins.
- Do not claim the motion looks right; you cannot see it. Say what to check.
