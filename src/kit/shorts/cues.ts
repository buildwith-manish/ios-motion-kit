/**
 * Cue sheet types for the end card's SFX. Ported from PayRanked-video3 (branch video-2-shorts,
 * src/audio/cues.ts); manifest.json carries only the nine sounds the card plays (the video repo's
 * full manifest stays there). A cue says "this sound's main impact lands on frame `at`" (local to
 * its Sequence); sfx.tsx starts the file early by its `peak` (see manifest.json).
 */
import manifest from './manifest.json';

export type SfxName = keyof typeof manifest;
export type Cue = {
  sfx: SfxName;
  /** frame (local to the shot) on which the sound's main impact lands */
  at: number;
  /** relative loudness of this cue, 0..1 */
  gain: number;
  /** a hero cue is never ducked by the voice-over and pulls the music down around it */
  hero?: boolean;
};
