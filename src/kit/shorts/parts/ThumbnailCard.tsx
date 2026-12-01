// src/kit/shorts/parts/ThumbnailCard.tsx
//
// The long-video thumbnail the end card morphs into (spec §8 "Thumbnail",
// §9 principles 7 and 9). One shared-element move from `fromRect` to `toRect`
// with a constant small corner radius, then a tiny drift over the hold. A pure
// function of `frame` + `fps`; every window is in seconds.
//
// Before the morph starts this renders nothing: the source pill/link owns the
// frame until then, and this card takes over on exactly `fromRect`.

import React from 'react';
import {Img} from 'remotion';
import {sharedElement} from '../../morph/sharedElement';
import {rgba} from '../../tokens/color';
import {unit} from '../../tokens/helpers';
import {SHORT_END_SECONDS} from '../timing';
import {GLASS, GRID, RADIUS, THUMBNAIL, TYPE} from '../tokens';
import type {Rect, ThumbnailCardProps} from './contracts';

/** Content cross-fade windows, as shares of the morph's duration. */
export const THUMBNAIL_CROSSFADE = {
  titleOut: {from: 0, to: 0.3},
  imageIn: {from: 0.15, to: 0.6},
} as const;

/** Hold drift of the picture inside the (still) card: 1-2% scale, a few px. */
export const THUMBNAIL_DRIFT = {scale: 0.015, shiftGridUnits: 0.5} as const;

/** Fade-in of the duration chip once the card has settled. */
export const THUMBNAIL_CHIP_IN_SECONDS = 0.2;

export interface ThumbnailCardState {
  /** False before the morph starts. */
  visible: boolean;
  /** Morph spring progress, exactly 0 at the start and 1 at the end. */
  progress: number;
  /** Card box in canvas units; equals `fromRect` / `toRect` at the two ends. */
  rect: Rect;
  titleOpacity: number;
  /** Opacity of the picture, vignette and play badge. */
  imageOpacity: number;
  chipOpacity: number;
  /** Hold drift, 0-1. */
  drift: number;
}

export type ThumbnailCardTiming = Pick<
  ThumbnailCardProps,
  'frame' | 'fps' | 'fromRect' | 'toRect' | 'morphStartSeconds' | 'morphEndSeconds' | 'settleSeconds'
>;

/** Smoothstep of `value` across `from`..`to`; a step if the window is empty. */
const ramp = (value: number, from: number, to: number): number => {
  if (to <= from) return value >= from ? 1 : 0;
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

export const thumbnailCardState = ({
  frame,
  fps,
  fromRect,
  toRect,
  morphStartSeconds,
  morphEndSeconds,
  settleSeconds,
}: ThumbnailCardTiming): ThumbnailCardState => {
  const seconds = frame / fps;
  const duration = Math.max(0, morphEndSeconds - morphStartSeconds);
  // Default response (fills the window) of the kit's critically damped spring:
  // position and size share it, and it lands without overshoot.
  const morph = sharedElement({
    from: fromRect,
    to: toRect,
    frame,
    fps,
    start: morphStartSeconds,
    duration,
    spring: {curve: 'spring'},
  });
  const share = duration > 0 ? (seconds - morphStartSeconds) / duration : seconds >= morphStartSeconds ? 1 : 0;
  const holdFrom = Math.max(settleSeconds, morphEndSeconds);
  const {titleOut, imageIn} = THUMBNAIL_CROSSFADE;
  const {x, y, width, height} = morph.rect;

  return {
    visible: seconds >= morphStartSeconds,
    progress: morph.progress,
    rect: {x, y, width, height},
    titleOpacity: 1 - ramp(share, titleOut.from, titleOut.to),
    imageOpacity: ramp(share, imageIn.from, imageIn.to),
    chipOpacity: ramp(seconds, holdFrom, holdFrom + THUMBNAIL_CHIP_IN_SECONDS),
    drift: ramp(seconds, holdFrom, SHORT_END_SECONDS),
  };
};

export const ThumbnailCard: React.FC<ThumbnailCardProps> = (props) => {
  const {theme, src, title, durationLabel} = props;
  const state = thumbnailCardState(props);
  if (!state.visible) return null;

  const u = unit(theme);
  const {rect} = state;
  const ink = theme.colors.text.primary;
  const shade = theme.colors.background.deep;
  const grid = GRID * u;

  const driftScale = 1 + THUMBNAIL_DRIFT.scale * state.drift;
  // The shift never exceeds the margin the scale adds, so no edge shows.
  const driftShift = Math.min(
    THUMBNAIL_DRIFT.shiftGridUnits * grid * state.drift,
    (rect.width * (driftScale - 1)) / 2,
  );

  const badge = Math.min(THUMBNAIL.playBadgeDiameterPx * u, rect.height / 2);
  const labelStyle: React.CSSProperties = {
    color: ink,
    fontSize: TYPE.uiLabelMinPx * u,
    fontWeight: TYPE.uiWeight.max,
    letterSpacing: `${TYPE.uiTrackingEm}em`,
    lineHeight: 1.2,
    whiteSpace: 'nowrap',
  };

  return (
    <div
      style={{
        position: 'absolute',
        left: rect.x,
        top: rect.y,
        width: rect.width,
        height: rect.height,
        borderRadius: RADIUS.thumbnail * u,
        overflow: 'hidden',
        background: shade,
        fontFamily: theme.fonts.body,
      }}
    >
      <div style={{position: 'absolute', inset: 0, opacity: state.imageOpacity}}>
        <Img
          src={src}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: `translateX(${-driftShift}px) scale(${driftScale})`,
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: Math.min(THUMBNAIL.vignetteHeightPx * u, rect.height),
            background: `linear-gradient(to bottom, ${rgba(shade, 0)}, ${rgba(shade, THUMBNAIL.vignetteOpacity)})`,
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: (rect.width - badge) / 2,
            top: (rect.height - badge) / 2,
            width: badge,
            height: badge,
            borderRadius: '50%',
            background: rgba(shade, GLASS.minFillOpacity),
            opacity: THUMBNAIL.playBadgeOpacity,
          }}
        >
          {/* Unitless viewBox; the centroid sits on the circle's centre. */}
          <svg viewBox="0 0 100 100" width="100%" height="100%">
            <polygon points="40,32 70,50 40,68" fill={ink} />
          </svg>
        </div>
      </div>

      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          paddingLeft: 2 * grid,
          paddingRight: 2 * grid,
          opacity: state.titleOpacity,
        }}
      >
        <span style={{...labelStyle, overflow: 'hidden', textOverflow: 'ellipsis'}}>{title}</span>
      </div>

      <div
        style={{
          ...labelStyle,
          position: 'absolute',
          right: 2 * grid,
          bottom: 2 * grid,
          paddingLeft: 2 * grid,
          paddingRight: 2 * grid,
          paddingTop: grid / 2,
          paddingBottom: grid / 2,
          borderRadius: RADIUS.pill * u,
          background: rgba(shade, GLASS.minFillOpacity),
          fontVariantNumeric: 'tabular-nums',
          fontFeatureSettings: '"tnum"',
          opacity: state.chipOpacity,
        }}
      >
        {durationLabel}
      </div>

      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: 'inherit',
          boxShadow: `inset 0 0 0 ${GLASS.outerBorderWidthPx * u}px ${rgba(ink, GLASS.outerBorderOpacity)}`,
        }}
      />
    </div>
  );
};
