/**
 * The end card's SFX bus. Ported from PayRanked-video3 (branch video-2-shorts, src/audio/Sfx.tsx).
 *
 * In the video repo, SfxTrack ducks each cue under the voice-over envelope (src/audio/duck.ts)
 * through an `offset` prop; the end card always passed offset 10_000_000 -- far past the end of
 * the envelope -- so the duck never engaged (a Short has no voice-over). This port drops the duck
 * chain (vo-envelope.json, the hero beats and the music bed stay in the video repo) and plays
 * each cue at its plain gain.
 *
 * Sounds live at public/kit/shorts/sfx/<name>.wav, fetched from the video repo (see the pack
 * README); each file is started early by its `peak` (manifest.json) so its main impact lands on
 * the cue's frame.
 */
import React from 'react';
import {Audio, Sequence, staticFile} from 'remotion';
import {AUDIO} from './config';
import {Cue} from './cues';
import manifest from './manifest.json';
import {DESIGN_FPS, FPS} from './clock';

export const SfxTrack: React.FC<{cues: Cue[]}> = ({cues}) => {
  if (!AUDIO.sfx) return null;
  return (
    <>
      {cues.map((c, i) => {
        const m = manifest[c.sfx];
        const start = Math.round((c.at / DESIGN_FPS - m.peak) * FPS);
        const trim = Math.max(0, -start);
        const from = Math.max(0, start);
        const dur = Math.ceil(m.dur * FPS) - trim + 1;
        const gain = Math.min(1, c.gain * AUDIO.sfxLevel);
        return (
          <Sequence key={`${i}-${c.sfx}-${c.at}`} from={from} durationInFrames={dur} layout="none" name={`sfx ${c.sfx}`}>
            <Audio src={staticFile(`kit/shorts/sfx/${c.sfx}.wav`)} startFrom={trim} volume={gain} />
          </Sequence>
        );
      })}
    </>
  );
};
