// src/kit/shorts/parts/HeadlineWords.tsx
//
// End card headline (spec §8 "Type", §9 principle 14), built on the kit's
// `RevealText`: words fade and rise with a soft blur, 60-80 ms apart. The hero
// word enters last, on a spring 0.1 s slower, in the single accent colour.
// Inter Display, tight tracking, at most two lines. No sweep, slam or flash.
// A pure function of `frame` + `fps`.
//
// The video must load the kit's Inter Display faces (the `typeSystem: "ios"`
// fonts); the line breaks are computed from that face's width table.

import React from 'react';
import {fitText, splitWords} from '../../text/layout';
import {metricsForFace} from '../../text/metrics';
import {RevealText} from '../../text/RevealText';
import type {TimedWord} from '../../text/types';
import {unitEnter, unitStyle} from '../../text/unitMotion';
import {unit} from '../../tokens/helpers';
import type {Theme} from '../../tokens/types';
import {applyTypeSystem} from '../../type/iosType';
import {GRID, SAFE_ZONE, TYPE} from '../tokens';
import type {HeadlineWordsProps} from './contracts';

/** Allowed gap between word starts; `staggerSeconds` is clamped into it. */
export const HEADLINE_STAGGER_SECONDS = {min: 0.06, max: 0.08} as const;

/** Extra spring response of the hero word over the other words. */
export const HEADLINE_HERO_SLOWER_SECONDS = 0.1;

/** Starting offset of a word (design units) and starting blur, on the 8 grid. */
const WORD_RISE = 2 * GRID;
const WORD_BLUR = GRID;

export interface HeadlineWord {
  text: string;
  hero: boolean;
  /** Start of this word's reveal, seconds after the headline's `inSeconds`. */
  startSeconds: number;
}

/**
 * Words in reading order with their start times. Plain words enter first, in
 * order; hero words (wherever they sit in the line) enter after all of them.
 */
export const headlineSchedule = (
  segments: HeadlineWordsProps['words'],
  staggerSeconds: number,
): HeadlineWord[] => {
  const gap = Math.min(HEADLINE_STAGGER_SECONDS.max, Math.max(HEADLINE_STAGGER_SECONDS.min, staggerSeconds));
  const words = segments.flatMap((segment) => {
    const hero = typeof segment !== 'string';
    return splitWords(typeof segment === 'string' ? segment : segment.hero).map((text) => ({text, hero}));
  });
  const order = [...words.filter((w) => !w.hero), ...words.filter((w) => w.hero)];
  return words.map((word) => ({...word, startSeconds: order.indexOf(word) * gap}));
};

/** The kit theme narrowed to the headline's face, weight and tracking. */
const headlineTheme = (theme: Theme): Theme => {
  const ios = applyTypeSystem(theme, 'ios');
  return {
    ...ios,
    weights: {...ios.weights, bold: TYPE.headlineWeight.min},
    type: {
      ...ios.type,
      display: {...ios.type.display, family: 'display', tracking: TYPE.headlineTrackingEm},
    },
  };
};

export interface HeadlineFit {
  /** Canvas units. */
  fontSize: number;
  maxWidth: number;
  /** False when the copy had to shrink below the hero minimum size. */
  meetsHeroMin: boolean;
  /** False when even the smallest size needs more than two lines. */
  fitsLines: boolean;
}

/**
 * The hero minimum size if the copy fits in two lines at it. Longer copy
 * shrinks to keep two lines and reports `meetsHeroMin: false`: shorten it.
 */
export const headlineFit = (segments: HeadlineWordsProps['words'], theme: Theme): HeadlineFit => {
  const u = unit(theme);
  const maxWidth = (SAFE_ZONE.x[1] - SAFE_ZONE.x[0]) * u;
  const heroMin = TYPE.headlineHeroMinPx * u;
  const text = headlineSchedule(segments, HEADLINE_STAGGER_SECONDS.min)
    .map((w) => w.text)
    .join(' ');
  const {fontSize, fits} = fitText(text, {
    maxWidth,
    maxFontSize: heroMin,
    maxLines: TYPE.headlineMaxLines,
    metrics: metricsForFace('display', TYPE.headlineWeight.min),
    letterSpacingEm: TYPE.headlineTrackingEm,
    lineHeight: theme.type.display.lineHeight,
  });
  return {fontSize, maxWidth, meetsHeroMin: fontSize >= heroMin, fitsLines: fits};
};

export const HeadlineWords: React.FC<HeadlineWordsProps> = ({
  frame,
  fps,
  theme,
  words,
  inSeconds,
  staggerSeconds,
}) => {
  const schedule = headlineSchedule(words, staggerSeconds);
  const {fontSize, maxWidth} = headlineFit(words, theme);
  const look = headlineTheme(theme);
  const response = look.motion.spring.SMOOTH;
  const timings: TimedWord[] = schedule.map((w) => ({text: w.text, start: w.startSeconds, end: w.startSeconds}));

  return (
    <div data-kit-role="hero">
      <RevealText
        theme={look}
        frame={frame}
        fps={fps}
        timings={timings}
        mode="words"
        start={inSeconds}
        response={response}
        rise={WORD_RISE}
        blur={WORD_BLUR}
        role="display"
        weight="bold"
        color="primary"
        align="center"
        fontSize={fontSize}
        maxWidth={maxWidth}
        maxLines={TYPE.headlineMaxLines}
        renderWord={({text, index}, node) => {
          const word = schedule[index];
          if (!word?.hero) return node;
          // Same kit unit motion as the other words, on the slower spring.
          const state = unitEnter(frame / fps, inSeconds + word.startSeconds, {
            response: response + HEADLINE_HERO_SLOWER_SECONDS,
            rise: WORD_RISE * unit(theme),
            blur: WORD_BLUR,
            scale: 1,
          });
          return <span style={{display: 'inline-block', ...unitStyle(state), color: look.colors.accentText}}>{text}</span>;
        }}
      />
    </div>
  );
};
