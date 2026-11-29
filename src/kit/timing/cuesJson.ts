import type {TimedWord} from '../text/types';

/** One event of a voiceover_sync_v2 cues.json. */
export interface CuesEvent {
  id: string | number;
  t: number;
  kind: 'scene' | 'land';
  ref?: string | number | null;
}

/** Subset of cues.json the kit reads (see docs/cues.md). */
export interface CuesJson {
  version: number | string;
  events: readonly CuesEvent[];
  lines: readonly {id: string | number; start: number; end: number; scene?: string | number | null; status?: string; land?: {t: number} | null}[];
  words: readonly {w: string; start: number; end: number; line?: string | number | null}[];
  beats?: {bpm?: number; beats?: readonly number[]; downbeats?: readonly number[]} | null;
}

/** Whisper words of cues.json as TimedWord[] for TimingTimeline, RevealText and anchors (audio seconds). */
export const wordsFromCues = (cues: CuesJson): TimedWord[] => cues.words.map((w) => ({text: w.w, start: w.start, end: w.end}));

/** Beat grid (ascending seconds) of cues.json; `downbeatsOnly` uses the bar starts. Empty when the file has no beats. */
export const beatGridFromCues = (cues: CuesJson, downbeatsOnly = false): number[] =>
  [...((downbeatsOnly ? cues.beats?.downbeats : cues.beats?.beats) ?? [])].sort((a, b) => a - b);
