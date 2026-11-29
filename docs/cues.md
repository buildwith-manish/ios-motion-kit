# cues.json: word-accurate timing from the Whisper notebook

`cues.json` is the export of the `voiceover_sync_v2` notebook (Whisper word times plus a beat map). The pipeline reads it through
`config.cuesFile` (default `scripts/cues.json`). `vo_words.py` (pocketsphinx) stays as the fallback when there is no `cues.json`.

```text
{ "version": 2, "source": "...", "audio": {"path": "...", "duration": 183.4}, "loudness": {...},
  "events": [{"id": "e1", "t": 0.5, "kind": "scene" | "land", "ref": "l1"}],
  "lines":  [{"id": "l1", "scene": "s1", "start": 0.5, "end": 2.5, "clip_start": 0, "clip_end": 2, "score": 0.97, "status": "OK", "land": {"t": 1.52}}],
  "words":  [{"w": "Sound", "start": 0.5, "end": 0.9, "line": "l1"}],
  "beats":  {"bpm": 120, "beats": [0, 0.5, 1], "downbeats": [0, 2]} | null }
```

All times are seconds on the audio timeline. Schema: `scripts/pipeline/cues.schema.json` (extra keys are allowed).
Assumptions to confirm against a real export: `audio.duration` (or `duration_s`/`seconds`) holds the length; `words[].start` and
`lines[].start` share one timeline; `clip_start`/`clip_end` are carried but not used.

## Check

`npm run kit:cues-check [-- --file cues.json --audio-duration 183.4]` exits 1 on any error, 2 when the file is missing:

- event, line, word and beat times sorted ascending; no negative times; ids unique (events, lines);
- a line ends after it starts and inside the audio duration (unknown duration is a warning); word ends inside it too;
- every line has `status` `OK`; `land.t` lies inside its line; a `land` event with `ref` lies inside that line;
- warnings: overlapping lines, words naming an unknown line.

## Import

`npm run kit:cues-import` runs the same checks (`-- --force` imports anyway) and writes
`wordsFile` in the vo_words.py format (`{line id: [[word, seconds from line start]]}`, so `kit:vo-layout` and the scenes use the Whisper times) and
`<wordsFile>.timed.json` = `{words: [{text, start, end}], events: [{id, t, kind, ref, frame}], beats}`. Then re-run `npm run kit:vo-layout`.

## In the kit

```ts
import cuesJson from './cues.json';                    // your exported file
import {TimingTimeline, wordsFromCues, beatGridFromCues, snapToBeat, eventFrame, eventCues, CueTrack} from '../kit';

const words = wordsFromCues(cuesJson);                  // TimedWord[] for TimingTimeline, RevealText, anchors (word('hit'))
const grid = beatGridFromCues(cuesJson);                // or (cuesJson, true) for bar starts
const {cues, dropped} = eventCues(cuesJson.events, {fps: 60, snap: {grid, maxShift: 0.06}});
<CueTrack cues={cues} fps={60} />
```

- `snapToBeat(t, grid, {strength, maxShift})`: nearest beat (ties go to the earlier one), blended by `strength`, ignored beyond `maxShift`; empty grid returns `t`.
- `eventFrame(t, fps)`: `round(t * fps)` for any fps.
- `eventCues(events, {fps, leadFrames = 2, rules, minSpacing = 0.12, snap})`: kind `scene` plays `whoosh-soft` (gain 0.6), `land` plays
  `impact-soft` (gain 0.85); each sound starts `leadFrames` before the (optionally beat-snapped, frame-rounded) hit; a sound closer than `minSpacing` s to the
  previous one is dropped (listed in `dropped`), so sounds never stack. Deterministic: ordered by time then input order.

Demo: `Kit-AudioSync-Demo` (+ `-Vertical`) uses a synthetic sample (`src/kit/demo/audioSyncSample.ts`) and the kit's generated SFX as the click track.
