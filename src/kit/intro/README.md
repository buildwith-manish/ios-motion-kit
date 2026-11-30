# intro

Channel intro driven by a `channelPack` (`../brand/channelPack.ts`): `IntroSting`, a pure timeline (`pure.ts`) and a sound cue list (`audio.ts`).

## Variants
| variant | picture |
|---|---|
| `tile` (default) | glass monogram tile springs in; the wordmark rises on the hit |
| `bars` | three bars grow 4 frames apart and collapse into the tile by the hit |
| `wordmark` | channel name (and tagline) only, set larger; no tile |

## `IntroSting` props
| prop | default | notes |
|---|---|---|
| `frame` | required | frame inside the intro |
| `pack` | required | `ChannelPack` |
| `variant` | `'tile'` | see above |
| `duration` | 2.4 | seconds, clamped to 1.2-3.0 |
| `hitAt` | 1.05 | second of the hit; clamped so reveal and exit fit |
| `theme` | `channelTheme(pack, 'dark')` | |
| `fps` | theme canvas fps | |

## Timeline (`introTimeline`)
| phase boundary | meaning |
|---|---|
| `build` (0) | tile or bars enter |
| `hit` | tile has settled; sound lands |
| `reveal` | hit + 0.05 s; wordmark mask rises |
| `hold` | up to 0.45 s after `reveal`; wordmark fully shown |
| `exitStart` | `end` - 0.3 s; fade and scale to 1.03 |
| `end` | the duration |

`introPhase(time, timeline)` returns `build | reveal | hold | exit | done`.

## Audio
`IntroSting` and the `intro` scene draw picture only. Sound is a separate cue list: `<CueTrack cues={introSoundCues({variant, duration, hitAt, sting: pack.stings.intro, audio: 'sting'})} />`.
`audio: 'sting'` (default) returns the kit cues (`pop`, `tick` for bars, `impact-soft`) plus `sting` when given; `audio: 'none'` returns no cues (bring your own wav).
`audio` is an option of `introSoundCues` only, not of the scene JSON.

## channelPack fields used
- `name`: wordmark.
- `monogram`: tile text (`tile`, `bars`).
- `lockup.tagline`: optional second line. `lockup.layout` is not used.
- `stings.intro`: only when passed to `introSoundCues` as `sting`.
- `channelTheme(pack, 'dark')` builds the theme from the pack's palette, look and fonts.

## Scene JSON (episode project)
`channelPack` is set once at the top level of `video.project.json`; the compiler copies it into the scene.

```json
{
  "channelPack": {"...": "a full ChannelPack, see ../brand/sample.thumb.json and channelPack.ts"},
  "scenes": [{"id": "open", "type": "intro", "duration": 2.4, "props": {"variant": "bars", "hitAt": 1.05}}]
}
```

`duration` must be 1.2-3.0 and `hitAt` must be positive and early enough to fit; `npm run kit:project-check` reports problems and lists the valid variants.

## Demos
`Kit-Intro-Demo` (1920x1080, 60 fps, 2.4 s per variant) and `Kit-Intro-Demo-Vertical` (1080x1920, 60 fps, 1.6 s per variant); entry `entry.tsx`. Both play `tile`, `bars`, `wordmark` in turn, without sound.
CI job `Intro mp4` (`[qa]` or manual run) renders `Kit-Intro-Demo` and uploads the artifact `intro-demo-mp4`.
