import type {CuesJson} from '../timing/cuesJson';

/**
 * SYNTHETIC sample in the voiceover_sync_v2 cues.json shape, for Kit-AudioSync-Demo and tests only (no real speech, no audio file):
 * 8 s at 120 bpm, three lines, scene events on the line starts and a landing on a key word in every line.
 */
export const AUDIO_SYNC_SAMPLE_SECONDS = 8;

export const AUDIO_SYNC_SAMPLE: CuesJson & {audio: {path: string; duration: number}} = {
  version: 2,
  audio: {path: 'synthetic', duration: AUDIO_SYNC_SAMPLE_SECONDS},
  events: [
    {id: 'e1', t: 0.5, kind: 'scene', ref: 'l1'},
    {id: 'e2', t: 1.52, kind: 'land', ref: 'l1'},
    {id: 'e3', t: 2.98, kind: 'scene', ref: 'l2'},
    {id: 'e4', t: 4.03, kind: 'land', ref: 'l2'},
    {id: 'e5', t: 5.5, kind: 'scene', ref: 'l3'},
    {id: 'e6', t: 6.51, kind: 'land', ref: 'l3'},
  ],
  lines: [
    {id: 'l1', scene: 's1', start: 0.5, end: 2.5, status: 'OK', land: {t: 1.52}},
    {id: 'l2', scene: 's2', start: 3, end: 5, status: 'OK', land: {t: 4.03}},
    {id: 'l3', scene: 's3', start: 5.5, end: 7.5, status: 'OK', land: {t: 6.51}},
  ],
  words: [
    {w: 'Sound', start: 0.5, end: 0.9, line: 'l1'},
    {w: 'lands', start: 0.95, end: 1.3, line: 'l1'},
    {w: 'on', start: 1.3, end: 1.45, line: 'l1'},
    {w: 'the', start: 1.45, end: 1.52, line: 'l1'},
    {w: 'hit', start: 1.52, end: 2.1, line: 'l1'},
    {w: 'Every', start: 3, end: 3.4, line: 'l2'},
    {w: 'cue', start: 3.45, end: 3.75, line: 'l2'},
    {w: 'follows', start: 3.75, end: 4.03, line: 'l2'},
    {w: 'the', start: 4.03, end: 4.2, line: 'l2'},
    {w: 'beat', start: 4.2, end: 4.8, line: 'l2'},
    {w: 'Words', start: 5.5, end: 5.9, line: 'l3'},
    {w: 'set', start: 5.95, end: 6.2, line: 'l3'},
    {w: 'the', start: 6.2, end: 6.4, line: 'l3'},
    {w: 'pace', start: 6.51, end: 7.2, line: 'l3'},
  ],
  beats: {
    bpm: 120,
    beats: Array.from({length: 16}, (_, i) => i * 0.5),
    downbeats: Array.from({length: 4}, (_, i) => i * 2),
  },
};
