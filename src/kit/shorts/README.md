# shorts — the real Video 2 Shorts end card

The end card every Video 2 Short ends on, ported **verbatim** from the video repo
([PayRanked-video3](https://github.com/buildwith-manish/PayRanked-video3), branch `video-2-shorts`,
`src/video2/short/EndCard.tsx`): a 4 s card (`SHORT_CTA_SECONDS`) that demos, per platform, exactly
what the viewer taps after the Short — the YouTube "Related video" button, the Facebook
pinned-comment link (`'social'`), or the Instagram bio link — each ending on the long video's
thumbnail.

```tsx
import {ShortEndCard, ShortEndCardAudio} from 'src/kit/shorts';
// <ShortEndCard variant="youtube" />   also 'social' (Facebook) and 'instagram'
// <ShortEndCardAudio variant="social" />  the same card's SFX only (sound-only Shorts)
```

## What was ported

| kit file | source (PayRanked-video3, `video-2-shorts`) |
| --- | --- |
| `EndCard.tsx` | `src/video2/short/EndCard.tsx` |
| `clock.ts` | `src/clock.ts` (the 30 fps design clock) |
| `theme.ts` | `src/theme.ts` (the subset the card reads: `C`, `F`, `sec`, `tabular`) |
| `motion.ts` | `src/motion.ts` (the subset the card animates with: `glide`, `slam`, `snap`, `tween`, `ramp`) |
| `cues.ts` + `manifest.json` | `src/audio/cues.ts` + `src/audio/manifest.json` (the nine sounds the card plays) |
| `sfx.tsx` | `src/audio/Sfx.tsx` (`SfxTrack`) |
| `Flash.tsx` | `src/components/common.tsx` (`Flash`) |
| `config.ts` | `src/timeline2.ts` (`VIDEO2_FRAMES`) + `src/audio/config.ts` (the mix subset) |
| `fonts.ts` | `src/fontshare/load-fonts.ts` (the two Fontshare faces, minus the Google fonts) |

Deliberate adaptations — everything else is the source untouched:

- **Imports are localized** to the files above; the source's unused `Glass` and `snap` imports are not carried.
- **Static-file paths** point at `public/kit/shorts/` (kit convention): `profile.png`,
  `thumbnail-video2.jpg`, `linkpage-poster.jpg`, `sfx/<name>.wav`, `fonts/*.woff2`.
- **`SfxTrack` drops its `offset` prop.** In the video repo it ducks cues under the voice-over
  envelope; the card always passed `offset={10_000_000}` — far past the end of the envelope, because
  a Short has no voice-over — so the duck never engaged. The kit port plays each cue at its plain
  gain.
- **`VIDEO_FRAMES = 16454`** is Video 2's real length (548.4667 s at 30 fps, from the voice-over
  layout), shown as the `9:08` label on the thumbnail.
- `theme.ts` types `tabular` with `CSSProperties` (the source relies on a UMD-global `React`).

## Assets

The card's assets are not in git (the kit keeps its clone small). They are fetched from the public
video repo by `.github/workflows/render-endcards.yml`, or by hand:

```sh
mkdir -p public/kit/shorts/sfx public/kit/shorts/fonts
B=https://raw.githubusercontent.com/buildwith-manish/PayRanked-video3/video-2-shorts/public
curl -fsSL $B/profile.png -o public/kit/shorts/profile.png
curl -fsSL $B/thumbnail-video2.jpg -o public/kit/shorts/thumbnail-video2.jpg
curl -fsSL $B/linkpage-poster.jpg -o public/kit/shorts/linkpage-poster.jpg
for s in hit_big whoosh_s pop tap_0 tap_1 click whoosh_m shimmer swish; do
  curl -fsSL $B/sfx/$s.wav -o public/kit/shorts/sfx/$s.wav
done
curl -fsSL $B/fonts/fontshare/satoshi/Satoshi-Variable.woff2 -o public/kit/shorts/fonts/Satoshi-Variable.woff2
curl -fsSL $B/fonts/fontshare/clash-display/ClashDisplay-Variable.woff2 -o public/kit/shorts/fonts/ClashDisplay-Variable.woff2
```

## Preview and render

```sh
npx remotion studio src/kit/shorts/preview/entry.tsx
# EndCard-youtube / EndCard-social / EndCard-instagram, 1080x1920 at 60 fps, 4 s
```

`.github/workflows/render-endcards.yml` (manual) fetches the assets and renders all three variants
with stills at the key times and a contact sheet, uploaded as artifacts.
