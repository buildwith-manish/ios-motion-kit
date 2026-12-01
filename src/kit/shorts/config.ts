/**
 * The Video 2 specifics the real end card carries, ported from PayRanked-video3 (branch
 * video-2-shorts).
 *
 * VIDEO_FRAMES is VIDEO2_FRAMES from src/timeline2.ts: Video 2's total length in design frames
 * (TOTAL_DESIGN = round(totalSeconds x 30), totalSeconds 548.4667 from the voice-over layout,
 * scripts/vo_layout.py -> src/audio/vo-layout.json). The card shows it as a mm:ss label on the
 * long video's thumbnail.
 *
 * AUDIO is the mix subset SfxTrack reads (src/audio/config.ts): the SFX bus switch and its
 * level. The per-cue gains in EndCard.tsx set how loud each sound is relative to the others.
 */

/** Video 2's total length, in design frames (30 fps): 548.4667 s -> 16454 (label: 9:08). */
export const VIDEO_FRAMES = 16454;

export const AUDIO = {
  /** Set false to silence the end card's SFX bus. */
  sfx: true,
  /** SFX bus level; files in public/kit/shorts/sfx are normalised to -1 dBFS peak. */
  sfxLevel: 0.26,
};
