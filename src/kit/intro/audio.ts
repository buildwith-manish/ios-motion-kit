import {cue, type Cue} from '../audio/cues';
import type {StingSpec} from '../brand/channelPack';
import {INTRO_BAR_COUNT, INTRO_BAR_STAGGER_FRAMES, introTimeline, type IntroTimelineInput, type IntroVariant} from './pure';

export interface IntroSoundSpec extends IntroTimelineInput {
  variant?: IntroVariant;
  /** 'sting' (default): kit SFX cues plus the pack sting on the hit. 'none': no cues (the video repo supplies its own wav). */
  audio?: 'sting' | 'none';
  /** `pack.stings.intro` (family, variant 0..2, gain 0..1). Omit for the kit cues only. */
  sting?: StingSpec;
  /** Frame rate, for the 4-frame bar stagger. Default 60. */
  fps?: number;
}

/**
 * Cue list of the intro (seconds from the start of the intro): tile land (`pop`), bar ticks (`tick`, bars variant only)
 * and the hit (`impact-soft`), plus the pack sting on the hit. Pure and deterministic; variants are fixed, not random.
 * @example <CueTrack cues={introSoundCues({variant: 'bars', sting: pack.stings.intro})} />
 */
export const introSoundCues = (spec: IntroSoundSpec = {}): Cue[] => {
  if (spec.audio === 'none') return [];
  const tl = introTimeline(spec);
  const fps = spec.fps ?? 60;
  const cues: Cue[] = [cue('pop', Math.max(0, tl.hit - 0.25), {variant: 1, gain: 0.7})];
  if (spec.variant === 'bars') {
    for (let i = 0; i < INTRO_BAR_COUNT; i++) cues.push(cue('tick', (i * INTRO_BAR_STAGGER_FRAMES) / fps + 0.04, {variant: 1, gain: 0.45, pan: (i - 1) * 0.3}));
  }
  cues.push(cue('impact-soft', tl.hit, {variant: 1, gain: spec.sting ? 0.45 : 0.75}));
  if (spec.sting) cues.push(cue(spec.sting.family, tl.hit, {variant: spec.sting.variant + 1, gain: spec.sting.gain}));
  return cues.sort((a, b) => a.at - b.at);
};
