# Studio production plan: from look-dev to final master

Video-agnostic plan for making a top-class video with the kit when render cost is not the constraint. It extends [studio-direction.md](studio-direction.md) (the principles) with the order of work, the finishing standard and the review loop. Universal rules in [style-guide.md](style-guide.md) still apply to every scene.

## 1. Look-dev before any building

Never commit to a look from a description. Before building scenes, produce three different art directions as high-resolution style frames of the same opening scene, and choose one.

Typical directions to explore:

| Direction | Idea | Strength | Risk |
|---|---|---|---|
| Recurring object | One physical object the whole story is about, shown in different states | Learn it once, read every scene instantly | Repetitive over a long runtime; forced onto data it does not suit |
| Typographic film | Large numerals lit and moved like product objects, almost nothing else on screen | Elegant, fast to read, suits vertical | Less visual variety |
| Miniature world | Subjects as small lit models on a surface, with a macro camera gliding between them (uses `src/kit/map` and `hero3d`) | Cinematic, strongly dimensional | Most production work |

Choose by the story's shape, not by taste alone. State the choice and the reason in the project's docs.

## 2. One world, several tools

The most likely winner is a hybrid: each technique is used only where it earns its place, tied together by one shared palette, light direction, type system and motion signature (defined once as tokens).

- Typography carries the personal story and the key numbers.
- A persistent object shows the one household, character or subject the viewer follows.
- A miniature or 3D world carries rankings, places and comparisons.

If a scene cannot say why it uses its technique, it should use a simpler one.

## 3. An emotional anchor

Data alone is cold. Give the viewer one small, persistent, abstract anchor (a household, a person, a place) that appears at the start, returns at each act and resolves at the end. Keep it abstract: no stock photography and no look-alike brand art.

## 4. Finishing standard

- True 3D lighting where it helps; hero objects may be pre-rendered in a 3D tool and composited with the motion graphics.
- Master at 4K and 60 fps, with motion blur, a colour grade, and grain or dither finishing (`src/kit/finish`).
- Custom sound design locked to motion (ticks on value changes, low hits on landings, airy movement sounds), a real music bed, and the loudness gate.
- Subtitles exported from the same words that are burned in.

## 5. An editorial pass, not only a design pass

Before building, review the full runtime as an editor would:

- Map where attention is likely to dip, scene by scene, and fix those first.
- Long repetitive sequences (a countdown, a ranked list) are the biggest risk. Give them escalation, changes of pace and moments to breathe.
- Be willing to trim, merge or reorder scenes when the edit improves.
- Open and close loops deliberately: set up a question early, pay it off late.

## 6. Vertical built in

If a vertical version is planned, design its layouts from the start (`layout` variants, landscape and vertical demos) instead of cropping the landscape master. Keep each hero element inside a central vertical safe column, and let secondary labels move to the top and bottom in vertical.

## 7. Review loop

Quality needs eyes on frames. Code cannot show whether a look works.

1. Render stills in CI for the scenes under review.
2. Make the stills viewable without downloading an artifact (artifact downloads and quota can be unavailable). Commit small JPG stills (at most 960 px wide, within [repo-rules.md](repo-rules.md)) to a throwaway branch of the video repo, not to the kit's main.
3. Review them, then approve or send back.
4. Repeat with motion clips once stills are approved.

## 8. Approval gates

| Gate | What is approved | Before |
|---|---|---|
| Look-dev | Chosen direction from the style frames | Any scene is built |
| Animatic | Pacing against the real voiceover, using plain shapes | World design |
| World | Tokens, type, light, materials, motion presets | Set pieces |
| Set piece stills | Composition and hierarchy of each scene | Its motion |
| Set piece motion | Timing, easing, landing on the spoken word | The next act |
| Sound | Mix, loudness and sync | Final render |
| Release | `kit:release-check`, contrast, safe area, motion audit, layout lint | Publishing |

## 9. What the kit does in this plan

Motion presets, camera, morph and transitions, 3D and map pieces, charts as starting points, finishing, timing and audio tooling, the QA gates, and the render pipeline (including the split render). It does not choose the look or build the scenes.
