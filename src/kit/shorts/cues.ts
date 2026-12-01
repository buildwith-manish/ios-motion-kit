// src/kit/shorts/cues.ts
//
// Sound design of the `shorts` end card (spec §10). Every cue time is derived
// from a key of `SHORT_END_CARD_TIMELINE` (timing.ts); no frame or second is
// hand-placed. The sounds are kit SFX families whose files exist in
// public/kit/sfx: pop, tap, impact-soft, slide, whoosh-soft, swipe,
// chime-success (each ships as -1, -2, -3 variants).
//
// Pure and seconds-based: it returns kit `Cue`s (seconds from the start of the
// card) and never reads the clock or a renderer. Feed the list to the kit
// `CueTrack`, or to `resolveCues` if you mix yourself, with `END_CARD_CUE_LIMITS`
// and `END_CARD_SFX_MIX`.

import {cue, resolveCues, type Cue, type CueLimits, type ResolveResult} from '../audio/cues';
import type {SfxMix} from '../audio/mix';
import type {EndCardConfig} from './config';
import {SHORT_END_CARD_TIMELINE, type ShortEndCardTimeline, type ShortEndCardVariant} from './timing';

/** What `endCardCues` reads from the config: the end-card copy is not needed, only the mute flag. */
export type EndCardCuesConfig = Partial<EndCardConfig> & {
  /** Same flag as `ShortEndCardProps.muteAudio`: true returns an empty list. */
  muteAudio?: boolean;
};

/** Spec §10: at most 3 sounds at once, no identical file within 120 ms. */
export const END_CARD_CUE_LIMITS: Required<CueLimits> = {
  maxSimultaneous: 3,
  minRepeatSeconds: 0.12,
};

/**
 * Mix defaults for callers who add a voice-over envelope: SFX duck 6 dB under
 * speech (kit ducking) and stay 3 dB below the voice RMS, so SFX peak below the voice.
 */
export const END_CARD_SFX_MIX: SfxMix = {
  duck: {depthDb: 6},
  voiceMarginDb: 3,
  masterGain: 0.85,
};

/** Linear gains on each family's kit default level. All quiet: this is UI, not a trailer. */
export const END_CARD_CUE_GAIN = {
  panelSlide: 0.5,
  pop: 0.6,
  tap: 0.9,
  /** The quiet low thump layered under every tap. */
  tapThump: 0.35,
  sheetSlide: 0.8,
  whoosh: 0.75,
  swipe: 0.8,
  settle: 0.5,
} as const;

/**
 * Spec §9 principle 6: the result starts 0.1 s after the press starts. Used
 * only where the timeline gives the press as the morph start (Facebook,
 * Instagram), so the morph sound follows its press.
 */
const PRESS_TO_RESULT_SECONDS = 0.1;

const hasSecondPress = (variant: ShortEndCardVariant): boolean => variant !== 'youtube';

/** The tap plus its quiet impact-soft layer, both at the press. */
const pressCues = (at: number): Cue[] => [
  cue('tap', at, {gain: END_CARD_CUE_GAIN.tap}),
  cue('impact-soft', at, {gain: END_CARD_CUE_GAIN.tapThump}),
];

/** Seconds of the tiny settle chime: at `settle`, or halfway through the Instagram scroll. */
const settleChimeAt = (variant: ShortEndCardVariant, t: ShortEndCardTimeline): number =>
  variant === 'instagram' ? t.settle + (t.loopFade - t.settle) / 2 : t.settle;

/**
 * Cues for one variant's 4.0 s run, sorted by time. Returns an empty list when
 * `config.muteAudio` is true.
 *
 * - panel rises (`panelIn`): quiet slide
 * - pill / bar / link appears (`row2`): soft pop
 * - first press (`press`): tap + impact-soft
 * - sheet rises (`resultStart`, Facebook and Instagram): slide
 * - second press (`morphStart`, Facebook and Instagram): tap + impact-soft
 * - morph (`morphStart`, YouTube; `morphStart` + 0.1 s, Facebook and Instagram): whoosh-soft
 * - Instagram scroll (`settle`): swipe
 * - settle: tiny chime-success
 */
export function endCardCues(variant: ShortEndCardVariant, config: EndCardCuesConfig = {}): Cue[] {
  if (config.muteAudio) {
    return [];
  }
  const t = SHORT_END_CARD_TIMELINE[variant];
  const cues: Cue[] = [
    cue('slide', t.panelIn, {gain: END_CARD_CUE_GAIN.panelSlide}),
    cue('pop', t.row2, {gain: END_CARD_CUE_GAIN.pop}),
    ...pressCues(t.press),
  ];
  if (hasSecondPress(variant)) {
    cues.push(cue('slide', t.resultStart, {gain: END_CARD_CUE_GAIN.sheetSlide}));
    cues.push(...pressCues(t.morphStart));
    cues.push(cue('whoosh-soft', t.morphStart + PRESS_TO_RESULT_SECONDS, {gain: END_CARD_CUE_GAIN.whoosh}));
  } else {
    cues.push(cue('whoosh-soft', t.morphStart, {gain: END_CARD_CUE_GAIN.whoosh}));
  }
  if (variant === 'instagram') {
    cues.push(cue('swipe', t.settle, {gain: END_CARD_CUE_GAIN.swipe}));
  }
  cues.push(cue('chime-success', settleChimeAt(variant, t), {gain: END_CARD_CUE_GAIN.settle}));
  return cues.sort((a, b) => a.at - b.at);
}

/**
 * The same cues after the kit's limiting (max 3 at once, no identical file
 * within 120 ms, seeded variant pick), for callers who mix themselves.
 */
export function endCardResolvedCues(
  variant: ShortEndCardVariant,
  config: EndCardCuesConfig = {},
  seed = 1,
): ResolveResult {
  return resolveCues(endCardCues(variant, config), {seed, limits: END_CARD_CUE_LIMITS});
}
