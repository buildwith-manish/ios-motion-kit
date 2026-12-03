/**
 * Host reaction sound, derived from the timeline (never hand-placed). Pure: returns kit cue objects; there is no audio
 * component here. Feed the result to the kit's audio (resolveCues / CueTrack), which enforces the limits: max 3
 * simultaneous and no identical file within 120 ms.
 */
import {cue, type Cue} from '../audio/cues';
import type {HostBeat} from './config';
import {hostTimeline, validateBeats} from './timing';

/** Linear gain multipliers on each family's default level (all quiet; the host is an accent, not a hit). */
export const HOST_CUE_GAIN = {pop: 0.6, impact: 0.5, tick: 0.7, slide: 0.7} as const;

/**
 * Cues for every beat: soft `pop` at entry start, quiet low `impact-soft` under a `tick` at the dissolve start,
 * `slide` at exit start. Throws (via validateBeats) when beats overlap. Times are absolute seconds; a beat with
 * `at < 0.5` starts before 0 and the kit resolver drops that cue as negative-time.
 * @example hostCues([{at: 2, to: 'stunned'}])
 */
export const hostCues = (beats: readonly HostBeat[]): Cue[] => {
  validateBeats(beats);
  const out: Cue[] = [];
  for (const beat of [...beats].sort((a, b) => a.at - b.at)) {
    const tl = hostTimeline(beat);
    out.push(
      cue('pop', tl.entryStart, {gain: HOST_CUE_GAIN.pop}),
      cue('impact-soft', tl.dissolveStart, {gain: HOST_CUE_GAIN.impact}),
      cue('tick', tl.dissolveStart, {gain: HOST_CUE_GAIN.tick}),
      cue('slide', tl.exitStart, {gain: HOST_CUE_GAIN.slide}),
    );
  }
  return out;
};
