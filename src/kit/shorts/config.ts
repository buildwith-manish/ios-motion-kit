// src/kit/shorts/config.ts
//
// Type-only module for the `shorts` end-card. Defines the shape of the
// placeholder data every ShortEndCard variant takes as props. No defaults,
// no implementation, nothing specific to any one video or series.

/** One segment of a headline: plain text, or the hero word to emphasise. */
export type EndCardHeadlineSegment = string | { hero: string };

/** Facebook-variant placeholder copy. */
export interface EndCardFacebookConfig {
  pinnedLabel: string;
  linkText: string;
}

/** Instagram-variant placeholder copy. */
export interface EndCardInstagramConfig {
  handle: string;
  name: string;
  bioLines: string[];
  linkText: string;
  linkRows: [string, string];
  pageTitle: string;
  tagline: string;
  chip: string;
  subscribeLabel: string;
}

/** Everything placeholder a ShortEndCard needs, independent of variant. */
export interface EndCardConfig {
  /** e.g. `['Full', 'ranking', '+', { hero: '#1' }]` */
  headline: EndCardHeadlineSegment[];
  channelHandle: string;
  pageName: string;
  /** Passed by the video repo via `staticFile`. */
  avatarSrc: string;
  /** Passed by the video repo via `staticFile`. */
  thumbnailSrc: string;
  /** Cut with an ellipsis like the real platform button. */
  longVideoTitle: string;
  durationLabel: string;
  facebook: EndCardFacebookConfig;
  instagram: EndCardInstagramConfig;
}

/** Which platform chrome the end card renders. */
export type ShortEndCardVariant = 'youtube' | 'facebook' | 'instagram';

/**
 * Props for `ShortEndCard`. `ThemeT` is left generic here since this module
 * owns only the shorts-specific shape, not the kit's theme type.
 */
export interface ShortEndCardProps<ThemeT = unknown> {
  variant: ShortEndCardVariant;
  config: EndCardConfig;
  theme: ThemeT;
  /** No default here; the component decides what happens when omitted. */
  durationSeconds?: number;
  /** Colour of the Short's first frame, so the last frames fade into it for a clean loop. */
  loopTo: string;
  muteAudio?: boolean;
}
