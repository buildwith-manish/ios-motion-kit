// src/kit/shorts/index.ts
//
// Public surface of the `shorts` pack.
//
// `config.ts` and `timing.ts` both declare `ShortEndCardVariant`; a plain
// `export *` from both would be an ambiguity error, so timing is re-exported
// by name and the type comes from config.

export * from './tokens';
export * from './config';
export {
  SHORT_END_SECONDS,
  SHORT_END_CARD_TIMELINE,
  secToFrame,
  shortEndFrames,
} from './timing';
export type {ShortEndCardTimeline} from './timing';
export * from './parts/contracts';
