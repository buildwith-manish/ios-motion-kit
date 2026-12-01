// src/kit/shorts/timing.ts
//
// Typed, per-variant timeline for the `shorts` end-card, in seconds.
// Values are derived from the 4.0 s timeline table in docs/prompts/spec/s9.md:
//
// | Time        | YouTube                      | Facebook                                               | Instagram                                       |
// |-------------|-------------------------------|---------------------------------------------------------|--------------------------------------------------|
// | 0.00-0.55   | headline words in, panel rises| same                                                      | same                                              |
// | 0.55-1.30   | channel row, then pill (offset)| page row, then comment bar                              | profile, bio, link (offset)                      |
// | 1.30-2.10   | touch glides in, hovers 0.15 s| same, to the bar                                         | same, to the bio link                            |
// | 2.10-2.25   | press, release                | press, release                                           | press, release                                   |
// | 2.25-3.05   | pill morphs to thumbnail      | comments sheet up (2.25-2.80); press about 2.9; link morphs (to 3.35) | Links sheet up; press row 2 about 2.85; page opens (to 3.1) |
// | 3.05-3.60   | thumbnail settles, chip in    | settles, caption in                                      | page scrolls to newest video                     |
// | 3.60-4.00   | loop fade                     | loop fade                                                 | loop fade                                        |
//
// The table gives exact numbers for row/column boundaries and for the
// parenthetical cues (2.80, 2.9, 3.35, 2.85, 3.1); it does not give an exact
// split for "X, then Y (offset)" within a block, or for the instant inside
// the press/release block where release begins. Those two sub-beats use a
// single small, named offset constant (`SUB_BEAT_OFFSET_SECONDS`) so every
// variant stays consistent and the value is easy to retune in one place.
//
// Pure, seconds-based, fps-parametric: this module holds no component state
// and does no rendering; `secToFrame` / `shortEndFrames` are the only
// fps-dependent conversions, and both are plain functions of their inputs.

export type ShortEndCardVariant = 'youtube' | 'facebook' | 'instagram';

/** Cue points (seconds from the start of the card) for one variant's run. */
export interface ShortEndCardTimeline {
  headlineIn: number;
  panelIn: number;
  row1: number;
  row2: number;
  touchGlide: number;
  hover: number;
  press: number;
  release: number;
  resultStart: number;
  morphStart: number;
  morphEnd: number;
  settle: number;
  loopFade: number;
}

/** Total runtime of the end card, in seconds. */
export const SHORT_END_SECONDS = 4;

/** Table-given block boundaries, named for reuse below. */
const BLOCK_1_START = 0.0; // headline + panel
const BLOCK_2_START = 0.55; // row group
const BLOCK_3_START = 1.3; // touch glide + hover
const BLOCK_3_END = 2.1;
const BLOCK_4_START = 2.1; // press + release
const BLOCK_5_START = 2.25; // result (sheet / morph) begins
const BLOCK_6_START = 3.05; // settle
const BLOCK_7_START = 3.6; // loop fade

/** "touch glides in, hovers 0.15 s" ends exactly at the press block. */
const HOVER_SECONDS = 0.15;

/**
 * The table describes some sub-beats qualitatively ("X, then Y (offset)")
 * without a number. This single offset stands in for all of them.
 */
const SUB_BEAT_OFFSET_SECONDS = 0.08;

const SHARED_HEAD: Pick<
  ShortEndCardTimeline,
  'headlineIn' | 'panelIn' | 'row1' | 'row2' | 'touchGlide' | 'hover' | 'press' | 'release' | 'resultStart'
> = {
  headlineIn: BLOCK_1_START,
  panelIn: BLOCK_1_START,
  row1: BLOCK_2_START,
  row2: BLOCK_2_START + SUB_BEAT_OFFSET_SECONDS,
  touchGlide: BLOCK_3_START,
  hover: BLOCK_3_END - HOVER_SECONDS,
  press: BLOCK_4_START,
  release: BLOCK_4_START + SUB_BEAT_OFFSET_SECONDS,
  resultStart: BLOCK_5_START,
};

export const SHORT_END_CARD_TIMELINE: Record<ShortEndCardVariant, ShortEndCardTimeline> = {
  // "pill morphs to thumbnail" occupies the whole 2.25-3.05 block as one move.
  youtube: {
    ...SHARED_HEAD,
    morphStart: BLOCK_5_START,
    morphEnd: BLOCK_6_START,
    settle: BLOCK_6_START,
    loopFade: BLOCK_7_START,
  },
  // comments sheet up at 2.25 (resultStart); link morph starts at the given
  // "press about 2.9" and ends at the given "(to 3.35)".
  facebook: {
    ...SHARED_HEAD,
    morphStart: 2.9,
    morphEnd: 3.35,
    settle: BLOCK_6_START,
    loopFade: BLOCK_7_START,
  },
  // Links sheet up at 2.25 (resultStart); page-open morph starts at the
  // given "press row 2 about 2.85" and ends at the given "(to 3.1)".
  instagram: {
    ...SHARED_HEAD,
    morphStart: 2.85,
    morphEnd: 3.1,
    settle: BLOCK_6_START,
    loopFade: BLOCK_7_START,
  },
};

/** Convert a time in seconds to a whole frame number at the given fps. */
export function secToFrame(sec: number, fps: number): number {
  return Math.round(sec * fps);
}

/** Frame length of the whole end card at the given fps. */
export function shortEndFrames(fps: number): number {
  return secToFrame(SHORT_END_SECONDS, fps);
}
