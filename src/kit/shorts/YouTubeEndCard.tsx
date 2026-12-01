// src/kit/shorts/YouTubeEndCard.tsx
//
// YouTube variant of the Short end card (spec s7 item 1, s9 timeline).
//
//   0.55  channel row: avatar, handle, Subscribe, each 60 ms after the last
//   0.63  dark pill (play triangle + long-video title, ellipsis)
//   1.30  touch glides in, hovers 0.15 s, presses at 2.10, releases
//   2.25  the pill becomes the 16:9 thumbnail: ONE shared-element move
//         (position, size and corner radius on one spring, no bounce);
//         the title fades out first, the picture and play badge fade in,
//         the duration chip arrives once settled (all in ThumbnailCard).
//
// Pure function of `frame` + `fps`; every time is in seconds and comes from
// `SHORT_END_CARD_TIMELINE.youtube`. Every raw number comes from `./tokens`,
// every colour from the theme. The headline and the loop fade are layered by
// the caller (ShortEndCard), not here.

import React from 'react';
import {Img} from 'remotion';
import {SPRING, iosSpring} from '../motion';
import {unit} from '../tokens/helpers';
import type {Theme} from '../tokens/types';
import type {EndCardConfig} from './config';
import {PhonePanel, phonePanelStateAt} from './parts/PhonePanel';
import {thumbnailCardState, ThumbnailCard} from './parts/ThumbnailCard';
import {TouchPoint, touchPointStateAt} from './parts/TouchPoint';
import type {Point, Rect, TouchPointProps} from './parts/contracts';
import {SHORT_END_CARD_TIMELINE} from './timing';
import type {ShortEndCardTimeline} from './timing';
import {GRID, PANEL_PADDING, PRESS, RADIUS, ROW_HEIGHT, SAFE_ZONE, TYPE} from './tokens';

/** Children of the channel row lag each other by this much (spec: 40-80 ms). */
export const YOUTUBE_ROW_STAGGER_SECONDS = 0.06;

/** The touch point fades out this long after it releases (it is gone as the morph runs). */
export const YOUTUBE_TOUCH_LINGER_SECONDS = 0.25;

/** The thumbnail is 16:9. */
const THUMBNAIL_ASPECT = 16 / 9;

/** Gap between the channel row and the pill, on the 8 px grid. */
const ROW_GAP = 3 * GRID;

/** Small rise of the row items as they enter. */
const ITEM_RISE = 2 * GRID;

/** Props: the placeholder config subset this variant needs, plus time. */
export interface YouTubeEndCardProps {
  frame: number;
  fps: number;
  theme: Theme;
  config: Pick<EndCardConfig, 'channelHandle' | 'avatarSrc' | 'thumbnailSrc' | 'longVideoTitle' | 'durationLabel'>;
  /** Label of the channel button. */
  subscribeLabel?: string;
  /** Defaults to the table in timing.ts. */
  timeline?: ShortEndCardTimeline;
}

/** All rects of the card in canvas coordinates. */
export interface YouTubeEndCardLayout {
  panel: Rect;
  /** Channel row, relative to the panel's padded inner box. */
  row: Rect;
  /** Pill and thumbnail: same x, width and top, so the morph grows downward. */
  pill: Rect;
  thumbnail: Rect;
  /** Where the touch point enters and where it taps. */
  touchFrom: Point;
  touchTo: Point;
}

/** Pure layout, derived only from the shorts tokens and the theme's unit. */
export const youtubeEndCardLayout = (theme: Theme): YouTubeEndCardLayout => {
  const u = unit(theme);
  const pad = PANEL_PADDING * u;
  const rowHeight = ROW_HEIGHT * u;
  const gap = ROW_GAP * u;

  const panelWidth = (SAFE_ZONE.x[1] - SAFE_ZONE.x[0] - 2 * PANEL_PADDING) * u;
  const innerWidth = panelWidth - 2 * pad;
  const thumbHeight = innerWidth / THUMBNAIL_ASPECT;
  const panelHeight = 2 * pad + rowHeight + gap + thumbHeight;

  const panel: Rect = {
    x: (SAFE_ZONE.x[0] + PANEL_PADDING) * u,
    y: SAFE_ZONE.y[1] * u - panelHeight,
    width: panelWidth,
    height: panelHeight,
  };
  const pillTop = panel.y + pad + rowHeight + gap;
  const pill: Rect = {x: panel.x + pad, y: pillTop, width: innerWidth, height: rowHeight};
  const thumbnail: Rect = {x: pill.x, y: pillTop, width: innerWidth, height: thumbHeight};

  return {
    panel,
    row: {x: 0, y: 0, width: innerWidth, height: rowHeight},
    pill,
    thumbnail,
    touchFrom: {x: panel.x + panelWidth - pad, y: panel.y + panelHeight - pad},
    touchTo: {x: pill.x + pill.width / 2, y: pill.y + pill.height / 2},
  };
};

/** Touch path and press timing for this variant, from the timeline. */
export const youtubeTouchProps = (
  layout: YouTubeEndCardLayout,
  tl: ShortEndCardTimeline,
): Omit<TouchPointProps, 'frame' | 'fps' | 'theme'> => ({
  path: [
    {at: layout.touchFrom, seconds: tl.touchGlide},
    {at: layout.touchTo, seconds: tl.hover},
  ],
  hoverSeconds: tl.press - tl.hover,
  pressSeconds: tl.press,
  releaseSeconds: tl.release,
  visibleFromSeconds: tl.touchGlide,
  visibleToSeconds: tl.release + YOUTUBE_TOUCH_LINGER_SECONDS,
});

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

/** Row items enter on a small, critically damped spring. */
const itemEnter = (seconds: number, start: number): {opacity: number; rise: number} => {
  const p = clamp01(iosSpring(seconds - start, SPRING.SNAPPY));
  return {opacity: p, rise: (1 - p) * ITEM_RISE};
};

export const YouTubeEndCard: React.FC<YouTubeEndCardProps> = ({
  frame,
  fps,
  theme,
  config,
  subscribeLabel = 'Subscribe',
  timeline = SHORT_END_CARD_TIMELINE.youtube,
}) => {
  const tl = timeline;
  const seconds = frame / fps;
  const u = unit(theme);
  const layout = youtubeEndCardLayout(theme);
  const touch = youtubeTouchProps(layout, tl);
  const ink = theme.colors.text.primary;
  const shade = theme.colors.background.deep;
  const grid = GRID * u;

  // Panel offset while it rises, so the pill never floats ahead of it.
  const panelState = phonePanelStateAt({inSeconds: tl.panelIn}, seconds);
  const panelOffset = (1 - panelState.shown) * (theme.canvas.height - layout.panel.y);

  // One shared element: pill rect -> thumbnail rect, with the card's own timing.
  const morphTiming = {
    frame,
    fps,
    fromRect: layout.pill,
    toRect: layout.thumbnail,
    morphStartSeconds: tl.morphStart,
    morphEndSeconds: tl.morphEnd,
    settleSeconds: tl.settle,
  };
  const card = thumbnailCardState(morphTiming);
  const rect = card.rect;

  // Corner radius travels with the box: full pill -> thumbnail radius, same progress.
  const pillRadius = Math.min(RADIUS.pill * u, layout.pill.height / 2);
  const radius = lerp(pillRadius, RADIUS.thumbnail * u, card.progress);

  // Press feedback lives on the whole shared element, so the release continues smoothly through the morph start.
  const touchState = touchPointStateAt(touch, seconds);
  const press = touchState?.press ?? 0;
  const pressScale = lerp(1, PRESS.scale, press);
  const pressDim = touchState?.dim ?? 1;

  const pillIn = itemEnter(seconds, tl.row2);
  const showPill = pillIn.opacity > 0 || card.visible;

  const right = theme.canvas.width - (rect.x + rect.width);
  const bottom = theme.canvas.height - (rect.y + rect.height);
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;

  const labelStyle: React.CSSProperties = {
    color: ink,
    fontFamily: theme.fonts.body,
    fontSize: TYPE.uiLabelMinPx * u,
    fontWeight: TYPE.uiWeight.max,
    letterSpacing: `${TYPE.uiTrackingEm}em`,
    lineHeight: 1.2,
    whiteSpace: 'nowrap',
  };

  const avatar = itemEnter(seconds, tl.row1);
  const handle = itemEnter(seconds, tl.row1 + YOUTUBE_ROW_STAGGER_SECONDS);
  const subscribe = itemEnter(seconds, tl.row1 + 2 * YOUTUBE_ROW_STAGGER_SECONDS);
  const triangle = TYPE.uiLabelMinPx * u;

  return (
    <div style={{position: 'absolute', inset: 0}}>
      <PhonePanel frame={frame} fps={fps} theme={theme} inSeconds={tl.panelIn} rect={layout.panel}>
        <div
          style={{
            position: 'absolute',
            left: layout.row.x,
            top: layout.row.y,
            width: layout.row.width,
            height: layout.row.height,
            display: 'flex',
            alignItems: 'center',
            gap: 2 * grid,
          }}
        >
          <Img
            src={config.avatarSrc}
            style={{
              width: layout.row.height,
              height: layout.row.height,
              borderRadius: '50%',
              objectFit: 'cover',
              flexShrink: 0,
              opacity: avatar.opacity,
              transform: `translateY(${avatar.rise}px)`,
            }}
          />
          <span
            style={{
              ...labelStyle,
              flex: 1,
              minWidth: 0,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              opacity: handle.opacity,
              transform: `translateY(${handle.rise}px)`,
            }}
          >
            {config.channelHandle}
          </span>
          <span
            style={{
              ...labelStyle,
              color: theme.colors.onAccent,
              background: theme.colors.accent,
              borderRadius: RADIUS.pill * u,
              paddingLeft: 3 * grid,
              paddingRight: 3 * grid,
              paddingTop: grid,
              paddingBottom: grid,
              flexShrink: 0,
              opacity: subscribe.opacity,
              transform: `translateY(${subscribe.rise}px)`,
            }}
          >
            {subscribeLabel}
          </span>
        </div>
      </PhonePanel>

      {showPill ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            clipPath: `inset(${rect.y}px ${right}px ${bottom}px ${rect.x}px round ${radius}px)`,
            transformOrigin: `${cx}px ${cy}px`,
            transform: `translateY(${card.visible ? 0 : panelOffset + pillIn.rise}px) scale(${pressScale})`,
            opacity: (card.visible ? 1 : pillIn.opacity) * pressDim,
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: rect.x,
              top: rect.y,
              width: rect.width,
              height: rect.height,
              background: shade,
            }}
          />
          <ThumbnailCard
            {...morphTiming}
            theme={theme}
            src={config.thumbnailSrc}
            title=""
            durationLabel={config.durationLabel}
          />
          <div
            style={{
              position: 'absolute',
              left: rect.x,
              top: rect.y,
              width: rect.width,
              height: rect.height,
              boxSizing: 'border-box',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              paddingLeft: 3 * grid,
              paddingRight: 3 * grid,
              opacity: card.titleOpacity,
            }}
          >
            <div style={{display: 'flex', alignItems: 'center', gap: 2 * grid, minWidth: 0, maxWidth: '100%'}}>
              <svg viewBox="0 0 100 100" width={triangle} height={triangle} style={{flexShrink: 0}}>
                <polygon points="30,15 85,50 30,85" fill={ink} />
              </svg>
              <span style={{...labelStyle, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis'}}>
                {config.longVideoTitle}
              </span>
            </div>
          </div>
        </div>
      ) : null}

      <TouchPoint frame={frame} fps={fps} theme={theme} {...touch} />
    </div>
  );
};
