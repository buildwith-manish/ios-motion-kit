# Host reaction template (src/kit/host/)
Goal: a recurring "host" character moment for videos. A figure (cutout or card) of the host rises in calm; on a beat (for example a big number landing) the expression changes to a second expression, by a short DISSOLVE (default) or a one-frame CUT (`expressionChange`), he holds, then slides out. The motion is identical in every video (the channel signature). Only the content changes per video: expression pair, side, intensity, outfit, beat time.
Video-agnostic: no channel names, no hard-coded asset paths outside the demo.

## Files
src/kit/host/: README.md, index.ts, tokens.ts, config.ts, timing.ts, cues.ts, stories.ts, HostReaction.tsx, parts/HostFigure.tsx, entry.tsx
tests/kit/hostTiming.test.ts, hostStories.test.ts, hostMotion.test.ts

## API
HostBeat {at (seconds: the moment the reaction LANDS; the dissolve starts 0.05 s before), from? (default 'calm'), to, side? (default 'right'), intensity? (0..1, default 1; scales entry travel, scale kick and push-in, NEVER timing), outfit? (default first key of the library)}
<HostReaction beats library presentation theme muteAudio />
Exports: hostTimeline(beat) (pure data of the table below), HOST_TOTAL_SECONDS = 1.55, hostCues(beats), pickExpression(story, avoid?).
pickExpression: gap-loss -> stunned, cost-bigger-than-expected -> worried, surprise-winner -> impressed, twist -> puzzled, good-news -> relieved, too-good-claim -> sceptical, win-lap -> smug, other -> calm. 'calm' is returned only for 'other'. If the mapped expression equals `avoid`, return its fallback instead: stunned -> worried, worried -> stunned, impressed -> smug, smug -> impressed, puzzled -> sceptical, sceptical -> puzzled, relieved -> impressed. 'other' with avoid = 'calm' returns 'calm' (nothing else fits).
presentation 'card': image clipped inside a rounded Glass card with a hairline border (works with raw uncut images). 'cutout': transparent PNG with a hairline edge and layered soft shadow, no card. Same motion for both.

## Motion (the signature). Seconds relative to t0 = at - 0.50. Verify at 30 and 60 fps.
0.00-0.35  rise in on a spring (SPRING.SNAPPY, bounce <= 0.10) from 120-160 px below rest (x intensity), scale 0.92 -> 1.0, tilt -3 deg -> 0; `from` expression shown
0.35-0.50  hold
0.50-0.60  dissolve from -> to: crossfade of two images in EXACTLY the same box, plus 1-1.5% scale kick (x intensity). With expressionChange 'cut' the swap happens on exactly one frame instead, hostChangeFrame = round(dissolveStart x fps), the frame of the quiet impact cue; timing and kick are unchanged
0.60-1.30  hold with a slow 2% push-in (ease-out) (x intensity)
1.30-1.55  exit: slide down and fade, faster than the entry
Rules: springs/ease-out only, never linear. No glow, flash, ripple, shake or zoom-punch. Motion blur only on fast entry/exit travel via gatedTravelBlur, cap 8 px, zero below 1 px/frame. Both images share one absolutely positioned box (objectFit contain, same size); if source sizes differ, warn in dev and still fit to the same box. Figure height about 38% of canvas height, 80 px (token) from the chosen side, bottom-anchored. Beats may not overlap: if two beats are closer than HOST_TOTAL_SECONDS apart, throw a clear error.

## Sound (derived from the timeline, never hand-placed)
soft `pop` at entry start; quiet low `impact-soft` under a `tick` at the dissolve; `slide` or `whoosh-soft` at exit start. Max 3 simultaneous, no identical file within 120 ms. `muteAudio` disables.

## Demo comps (entry.tsx)
Kit-HostReaction-Demo: 1920x1080 @ 60 fps, about 8 s. Dark kit background. A large number rolls up and settles on $316 (stand-in beat). Beat 1 at the settle: from calm to stunned, side right, presentation card. Beat 2 at about 5.5 s: same pair, side left, intensity 0.5.
Kit-HostReaction-Demo-Vertical: 1080x1920 @ 30 fps, same content.
Images: staticFile('kit/demo/host/blazer/<expression>.png').

## Tests
hostTiming: table holds exactly at 30 and 60 fps; dissolve 0.50-0.60; exit ends 1.55; cues inside 0..1.55; overlapping beats throw; intensity never changes timing.
hostStories: every story maps as above; `avoid` is never returned.
hostMotion: sampling at 60 fps: entry scale overshoot <= 4%, dissolve opacity monotonic, no velocity jump at entry-to-hold.

## Test render
Add preset "preview-1080" to render-presets.json: {"profile":"draft","scale":1,"crf":28,"x264Preset":"veryfast","audioBitrate":"128k"}. Renders are CI-only: run workflow render-test-1080p.yml with comp=Kit-HostReaction-Demo, entry=src/kit/host/entry.tsx, chunk_frames=600, preset=preview-1080. Stills at 0.20, 0.45, 0.55, 0.65, 1.00, 1.45 s (first beat) and 5.80 s (second beat).

## README must say
what it is; props; timing table; how a video repo uses it (library public/host/<outfit>/<expression>.png, a `host` config per video); RULE: always generate each new expression by editing the ORIGINAL calm base image of that outfit, never the previous expression (keeps alignment, stops identity drift); the image prompt template:
"Edit the attached image. Change ONLY his facial expression. Keep everything else identical: same man, same hair, beard and outfit, same lighting, same framing, head position and size, same background. New expression: {EXPRESSION}. Make it read clearly at small size and look natural, not cartoonish. No text, no extra objects. Do not move or resize his head or shoulders."
and the story-to-expression table; and that photorealistic AI-generated characters need YouTube's altered/synthetic content disclosure at upload.

## Do not
Edit existing kit modules except: additive src/kit/index.ts export, src/Root.tsx, CLAUDE.md map line, CHANGELOG.md, render-presets.json. Expression change only as `expressionChange` 'dissolve' (default) or 'cut' (one frame, on the impact cue); never any other hard cut. Never claim the motion looks right (you cannot see it).

## CHECKLIST
- [x] Part 0  spec, images, config.ts
- [x] Part 1  timing.ts + hostTiming test
- [x] Part 2  stories.ts + hostStories test + preview-1080 preset
- [x] Part 3  tokens.ts + parts/HostFigure.tsx
- [x] Part 4  README + CHANGELOG
- [x] Part 5  cues.ts + hostMotion test
- [x] Part 6  HostReaction.tsx
- [x] Part 7  entry.tsx + Root + index + CLAUDE.md map
- [ ] Part 8  checks, push, render, report
- [x] Cutouts  scripts/kit_host_cutout.py + public/kit/demo/host/blazer-cutout/{calm,stunned}.png (no numbered part; added by the cutout task)
- [x] Cutout presentation  tokens.ts (cutoutHeightRatio, cutoutImageAspect, cutoutBleed) + HostFigure.tsx/HostReaction.tsx sized and anchored for the 898x900 blazer-cutout PNGs: ~58% of canvas height, bottom corner, bleeding past the bottom edge; existing hairline edge, soft shadow and entry/exit springs reused unchanged (no numbered part)
- [x] Depth stage  opt-in `depth` + `behind` props on HostReaction (default off): CameraRig slow push-in + DepthLayers parallax, number on a far layer tucked behind the shoulder (src/kit/host/depth.ts, tokens.ts depth tokens, tests/kit/hostDepth.test.ts); unit tests only, nothing viewed or rendered (no numbered part)
- [x] Compare demos  Kit-HostReaction-Demo-Cut + Kit-HostReaction-Demo-Dissolve (src/kit/host/HostCompareDemo.tsx, registered in entry.tsx + Root.tsx; 1920x1080 @ 60 fps): cutout, depth on, $316 behind the shoulder, one beat, plays once. uses Part 3's `expressionChange`; unit tests only, nothing rendered (no numbered part)
- [x] Expression change  `expressionChange: 'cut'|'dissolve'` on HostReaction (default 'dissolve', existing output unchanged; replaces the unreleased `swap` prop): 'cut' swaps on exactly one frame, hostChangeFrame = round(dissolveStart x fps), the same rounding CueTrack uses, so the quiet impact cue lands on that frame; hostExpressionAmount pure; hostMotion test extended for 24/30/60 fps; spec lines on hard cuts updated (no numbered part)
