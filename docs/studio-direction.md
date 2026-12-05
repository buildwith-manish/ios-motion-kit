# Studio direction: designing bespoke, studio-grade videos with the kit

Status: direction document for all videos made with this kit. It is not tied to any one video. [style-guide.md](style-guide.md) governs the kit's own scene templates and packs (the iOS look is their default, not a requirement) and holds the universal rules that apply to bespoke scenes too.

Order of work, finishing standard and review loop: [studio-production-plan.md](studio-production-plan.md).

## The idea in one paragraph

The kit's job is to make motion feel as smooth and effortless as iOS and to catch mistakes before a render. It does not decide what a video looks like. A top-class video gives every beat of its story its own visual idea, built around the data, in one consistent world. The kit supplies the physics, the camera, the checks and the render pipeline; the video's own code supplies the design.

The quality target is the craft of Apple's product films and Apple's design guidelines, applied to original work. Learn the principles and techniques; never copy the assets or the look. No phone or device frames, no copies of system apps, and no look-alike system UI, unless a video's story is literally about a phone.

## Craft reference: Apple's guidelines and ad language, applied originally

**From Apple's Human Interface Guidelines** (written for interfaces, but the principles transfer to film): clarity (content is legible and the hierarchy is obvious at a glance), deference (the design serves the content and nothing decorative competes with it), and depth (layers, blur and motion explain what relates to what). The guideline areas map to video like this:

| Guideline area | In a video |
|---|---|
| Typography | Large, confident type with strong weight contrast and few words on screen |
| Color | Restrained and purposeful: one hero colour per idea, semantic gain and loss |
| Materials | Translucency and blur used to show depth, not as decoration |
| Layout | Generous negative space and strict alignment |
| Motion | Purposeful, physical, brief and continuous; every move explains something |

**From Apple product films** (patterns observed in the ads, not a published guide): one subject per shot; slow, unhurried camera moves with perfect easing; macro detail and deliberate lighting; big type that lands in sync with the voice; a restrained palette with one hero colour; plenty of empty space; a rhythm of slow build then a precise hit; sound design locked to motion.

**Applying it uniquely.** Use the principles and techniques, never the assets, logos, typefaces, signature layouts or recognisable shot compositions. Give each channel or series a signature of its own: one signature motion (for example how a number lands), one signature material, one hero colour and one signature transition, defined once as tokens.

Tests before approving a scene:
- **Squint test:** the hierarchy is clear in one second with the eyes half closed.
- **Remove-the-logo test:** it is still recognisably this channel's, and not mistaken for Apple's.

## Two layers

| Layer | What it is | Who decides |
|---|---|---|
| Kit scenes and packs | Ready-made scene types and look packs (`src/kit/scenes`, `styles`) for fast, consistent videos. They default to the iOS look and follow style-guide.md. | The kit |
| Bespoke set pieces | Custom Remotion components in the video repo that are designed for one story beat. They use the kit's motion, camera, timing, audio and QA, and are free to look different. | The video |

A video can mix both, but a video that wants to feel studio-grade should make its hero beats bespoke and keep kit scenes for plain utility moments (disclaimers, method notes).

## Motion language (what to take from iOS)

1. **60 fps for hero motion.** Smoothness is mostly frame rate plus good curves. Decide the fps at the start; changing it later re-times everything. The split render keeps 60 fps affordable.
2. **Springs, never linear.** Use the kit's spring presets (`src/kit/motion`). A little overshoot and a soft settle make an object feel like it has weight. Linear fades and stiff ease-ins are the clearest sign of a template.
3. **Follow-through and stagger.** Children arrive slightly after parents, in a deliberate order. Nothing starts or stops abruptly.
4. **One object, many states.** Move between scenes by morphing a shared object (`src/kit/morph`, `transitions`) instead of cutting. The viewer should feel one continuous world.
5. **Numbers roll, they do not swap.** Digits animate into place with tabular figures. A key number lands with a small scale pulse that stands in for a haptic.
6. **The camera glides.** Use `src/kit/camera` for push-ins, pull-backs and parallax with eased starts and stops. Fast moves get motion blur (`finish`, motion blur settings).
7. **Depth is real.** Layered parallax, soft shadows, and optional `hero3d` objects. Avoid flat rectangles on a flat background.
8. **Timing follows the voice.** Visuals land on the frame the narrator stresses the word. Build an animatic first (see workflow).

## Visual identity rules (what makes it unique)

1. **One idea per scene, one hero object.** Everything else supports it or is removed.
2. **Data is the visual.** A quantity should grow, split, flow or travel. Putting a number on a card is the fallback, not the design.
3. **A metaphor per beat.** Ask what physical thing the idea is (a paycheck being carved up, a ranking as terrain the camera crosses) before choosing a chart.
4. **One world per video.** One palette, one type system (`src/kit/type`, `tokens`), one light direction, one material language. Define it once as tokens; do not hard-code colours or px values in components.
5. **One accent per scene.** Gain and loss colours stay the only other colours, and always come with an arrow or a sign (this rule from style-guide.md stays).
6. **Glass is a material, not a style.** Use `src/kit/glass` for a few surfaces. If everything is frosted, the video looks generic again.
7. **Original art only.** No Apple, bank, card or brand logos or trademarked system typefaces. Draw icons in code.
8. **Readable first.** Safe area, contrast and minimum sizes still apply to bespoke scenes. Check them early, not at the end.

## What the kit provides, and what a video builds

| Need | From the kit | Built in the video |
|---|---|---|
| Movement feel | `motion` springs, `morph`, `transitions`, loop helpers | Which object moves, and why |
| Camera | `camera`, motion blur in `finish` | The shot list |
| Depth and objects | `hero3d`, `map`, `background` | The metaphors and set designs |
| Charts | `charts`, `dataviz` as starting points | Custom marks for the story |
| Material | `glass` (sparingly), `tokens`, `type` | The world: palette, light, type use |
| Timing | `timing`, `audio`, cues and SRT tooling | The animatic and beat map |
| Quality | `qa`, `kit:review`, `kit:release-check`, loudness | Fixing what the gates find |
| Rendering | presets, `kit_ci_plan`, split render | Nothing |

## Workflow for a studio-grade video

0. **Brief.** Audience, platform and aspect ratio (16:9 or 9:16), fps, length, and 2 or 3 reference videos to match in quality. Aspect ratio changes the layout, so decide it first.
1. **Script and data locked.** Voiceover and datasets are inputs, not things to redesign around later.
2. **Beat map.** One row per scene: the idea, the metaphor, the hero object, the exact frames where numbers land.
3. **Storyboard.** Key frames per scene before any code.
4. **Animatic.** Plain shapes timed to the real voiceover. Approve pacing here; it is the cheapest place to fix it.
5. **World design.** Tokens, type scale, light, materials, motion presets chosen once.
6. **Set pieces, one at a time.** Build each as stills first, then motion. Approve each before the next. Use `kit:review` per scene.
7. **Integrate and sound pass.** Soft UI ticks on number changes, light whooshes on morphs, a quiet bed under the voice, mixed to the loudness target.
8. **QA gates.** `kit:release-check`, contrast, safe area, motion audit, layout lint, loudness. Fix everything red.
9. **Split preview, then final.** Review the preview for timing against audio, then render the final preset.

## Quality bar (check before the final render)

- Every scene has one clear hero and it is readable at a glance.
- No linear easing, no hard cuts between related scenes, no stationary frames longer than about a second without some life (loop helpers).
- Every key number lands on its spoken word.
- The same world appears in every scene: palette, type, light, material.
- No scene is a plain card carrying a number, except deliberate utility scenes.
- The squint test and the remove-the-logo test both pass.
- Gates are green, loudness is on target, subtitles match the spoken words.

## Anti-patterns

- Choosing a chart type first and a story second.
- Cards, panels and lists as the visual for the main idea.
- A different look per scene.
- Frosted glass on everything.
- Imitating device frames or system apps.
- Redesigning after the voiceover is recorded.
- Polishing a scene before its timing is approved.

## Candidate kit additions (check what already exists first)

These would make the workflow cheaper. None are built by this document; check `src/kit` before adding any.

- A bespoke-scene scaffold in `templates/video` (empty set piece wired to springs, camera, timing and QA).
- Shared helpers for follow-through and stagger patterns, if not already covered by `motion`.
- A landing pulse for `NumberText` (the number roll itself already exists), if not already available.
- An animatic renderer that turns a beat map and the voiceover into a plain timed preview.
