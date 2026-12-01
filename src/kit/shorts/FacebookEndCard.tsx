// src/kit/shorts/FacebookEndCard.tsx
//
// Facebook variant of the Short end card (spec s7 item 2, s9 timeline).
//
//   0.55  page row: avatar, name, Follow, each 60 ms after the last
//   0.63  "Write a comment..." bar
//   1.30  touch glides in to the bar, hovers 0.15 s, presses at 2.10, releases
//   2.25  tap 1: the comments sheet rises (bounce 0.12, the only overshoot);
//         the card behind it dims to about 70 % and scales down about 4 %;
//         the sheet content gets a short vertical motion blur while it moves
//   2.25  the touch lifts off the bar and glides to the link in the pinned comment
//   2.80  tap 2 presses the link (0.1 s before the morph, so the result never
//         starts before the press)
//   2.90  the link becomes the 16:9 thumbnail: ONE shared-element move (to 3.35),
//         no bounce, no blur; the link text fades out first, the picture in
//   3.05  caption row (avatar + title) comes in under the thumbnail
//
// Pure function of `frame` + `fps`; every time is in seconds and comes from
// `SHORT_END_CARD_TIMELINE.facebook`. Every raw number comes from `./tokens`
// (or is a multiple of GRID), every colour from the theme. The headline and
// the loop fade are layered by the caller (ShortEndCard), not here.

import React from 'react';
import type {CSSProperties} from 'react';
import {Img} from 'remotion';
import {Glass} from '../glass/Glass';
import {SPRING, blurFromVelocity, iosSpring} from '../motion';
import {rgba} from '../tokens/color';
import {elevationCss, px, unit} from '../tokens/helpers';
import type {Theme} from '../tokens/types';
import type {EndCardConfig} from './config';
import {PhonePanel} from './parts/PhonePanel';
import {thumbnailCardState, ThumbnailCard} from './parts/ThumbnailCard';
import {TouchPoint, touchPointStateAt} from './parts/TouchPoint';
import type {Point, Rect, TouchPointProps} from './parts/contracts';
import {SHORT_END_CARD_TIMELINE} from './timing';
import type {ShortEndCardTimeline} from './timing';
import {GLASS, GRID, PANEL_PADDING, PRESS, RADIUS, ROW_HEIGHT, SAFE_ZONE, TYPE} from './tokens';

/** Children of the page row lag each other by this much (spec: 40-80 ms). */
export const FACEBOOK_ROW_STAGGER_SECONDS = 0.06;

/** Tap 2 presses this long before the link morph starts (spec principle 6). */
export const FACEBOOK_TAP2_LEAD_SECONDS = 0.1;

/** Touch 1 is gone this long after it releases; touch 2 takes over from the bar. */
export const FACEBOOK_TOUCH1_LINGER_SECONDS = 0.12;

/** Touch 2 fades out this long after it releases (it is gone as the morph runs). */
export const FACEBOOK_TOUCH2_LINGER_SECONDS = 0.25;

/** Sheet presentation may bounce up to 0.12; nothing else overshoots. */
export const FACEBOOK_SHEET_BOUNCE = 0.12;

/** Motion blur on the sheet content: capped at 8 px (= one grid step). */
export const FACEBOOK_SHEET_BLUR_CAP_PX = GRID;

/** Caption row: the comment text is clamped to this many lines. */
export const FACEBOOK_COMMENT_MAX_LINES = 2;

/** The thumbnail is 16:9. */
const THUMBNAIL_ASPECT = 16 / 9;

/** Line heights as multiples of the font size. */
const LABEL_LINE = 1.2;
const TEXT_LINE = 1.3;

/** Gaps on the 8 px grid. */
const ROW_GAP = 3 * GRID;
const SHEET_GAP_SMALL = 2 * GRID;
const SHEET_GAP_LARGE = 3 * GRID;

/** Small rise of the row items as they enter. */
const ITEM_RISE = 2 * GRID;

/** Comment bar fill, as a share of the text colour. */
const BAR_FILL_OPACITY = 0.08;

const SVG_FILTER_ID = 'kit-fb-sheet-motion-blur';

/** Continuous (squircle) corners where the renderer supports `corner-shape`; plain radius elsewhere. */
const continuousCorners = {cornerShape: 'squircle'} as CSSProperties;

/** Props: the placeholder config subset this variant needs, plus time. */
export interface FacebookEndCardProps {
  frame: number;
  fps: number;
  theme: Theme;
  config: Pick<
    EndCardConfig,
    'pageName' | 'avatarSrc' | 'thumbnailSrc' | 'longVideoTitle' | 'durationLabel' | 'facebook'
  >;
  /** Label of the page button. */
  followLabel?: string;
  /** Placeholder of the comment bar. */
  commentPlaceholder?: string;
  /** Text of the pinned comment, shown above the link. */
  pinnedText?: string;
  /** Defaults to the table in timing.ts. */
  timeline?: ShortEndCardTimeline;
}

/** All rects of the card in canvas coordinates. */
export interface FacebookEndCardLayout {
  panel: Rect;
  /** Page row and comment bar, relative to the panel's padded inner box. */
  row: Rect;
  bar: Rect;
  /** Comments sheet. */
  sheet: Rect;
  /** Sheet blocks, relative to the sheet's padded inner box. */
  label: Rect;
  text: Rect;
  caption: Rect;
  /** Link and thumbnail: same x, width and top, so the morph grows downward. */
  link: Rect;
  thumbnail: Rect;
  /** Where touch 1 enters, where it taps the bar, where touch 2 taps the link. */
  touchFrom: Point;
  barCenter: Point;
  linkCenter: Point;
}

/** Pure layout, derived only from the shorts tokens and the theme's unit. */
export const facebookEndCardLayout = (theme: Theme): FacebookEndCardLayout => {
  const u = unit(theme);
  const pad = PANEL_PADDING * u;
  const rowHeight = ROW_HEIGHT * u;
  const gap = ROW_GAP * u;
  const labelPx = TYPE.uiLabelMinPx * u;

  const panelWidth = (SAFE_ZONE.x[1] - SAFE_ZONE.x[0] - 2 * PANEL_PADDING) * u;
  const innerWidth = panelWidth - 2 * pad;
  const x = (SAFE_ZONE.x[0] + PANEL_PADDING) * u;
  const bottom = SAFE_ZONE.y[1] * u;

  // Base panel: page row, then the comment bar.
  const panelHeight = 2 * pad + 2 * rowHeight + gap;
  const panel: Rect = {x, y: bottom - panelHeight, width: panelWidth, height: panelHeight};
  const row: Rect = {x: 0, y: 0, width: innerWidth, height: rowHeight};
  const bar: Rect = {x: 0, y: rowHeight + gap, width: innerWidth, height: rowHeight};

  // Comments sheet: label, comment text, link (becomes the thumbnail), caption row.
  const small = SHEET_GAP_SMALL * u;
  const large = SHEET_GAP_LARGE * u;
  const thumbHeight = innerWidth / THUMBNAIL_ASPECT;
  const label: Rect = {x: 0, y: 0, width: innerWidth, height: labelPx * LABEL_LINE};
  const text: Rect = {
    x: 0,
    y: label.y + label.height + small,
    width: innerWidth,
    height: labelPx * TEXT_LINE * FACEBOOK_COMMENT_MAX_LINES,
  };
  const linkTop = text.y + text.height + large;
  const caption: Rect = {x: 0, y: linkTop + thumbHeight + small, width: innerWidth, height: rowHeight};
  const sheetHeight = 2 * pad + caption.y + caption.height;
  const sheet: Rect = {x, y: bottom - sheetHeight, width: panelWidth, height: sheetHeight};

  const link: Rect = {x: sheet.x + pad, y: sheet.y + pad + linkTop, width: innerWidth, height: rowHeight};
  const thumbnail: Rect = {x: link.x, y: link.y, width: innerWidth, height: thumbHeight};

  return {
    panel,
    row,
    bar,
    sheet,
    label,
    text,
    caption,
    link,
    thumbnail,
    touchFrom: {x: panel.x + panelWidth - pad, y: panel.y + panelHeight - pad},
    barCenter: {x: panel.x + pad + bar.x + bar.width / 2, y: panel.y + pad + bar.y + bar.height / 2},
    linkCenter: {x: link.x + link.width / 2, y: link.y + link.height / 2},
  };
};

/** Touch paths and press timing for the two taps, from the timeline. */
export interface FacebookTouchProps {
  tap1: Omit<TouchPointProps, 'frame' | 'fps' | 'theme'>;
  tap2: Omit<TouchPointProps, 'frame' | 'fps' | 'theme'>;
}

export const facebookTouchProps = (layout: FacebookEndCardLayout, tl: ShortEndCardTimeline): FacebookTouchProps => {
  const hoverSeconds = tl.press - tl.hover;
  const tap2Press = tl.morphStart - FACEBOOK_TAP2_LEAD_SECONDS;
  const tap2Release = tap2Press + (tl.release - tl.press);
  return {
    tap1: {
      path: [
        {at: layout.touchFrom, seconds: tl.touchGlide},
        {at: layout.barCenter, seconds: tl.hover},
      ],
      hoverSeconds,
      pressSeconds: tl.press,
      releaseSeconds: tl.release,
      visibleFromSeconds: tl.touchGlide,
      visibleToSeconds: tl.release + FACEBOOK_TOUCH1_LINGER_SECONDS,
    },
    tap2: {
      // Lifts off the bar as the sheet starts to rise, arrives a hover before the press.
      path: [
        {at: layout.barCenter, seconds: tl.resultStart},
        {at: layout.linkCenter, seconds: tap2Press - hoverSeconds},
      ],
      hoverSeconds,
      pressSeconds: tap2Press,
      releaseSeconds: tap2Release,
      visibleFromSeconds: tl.resultStart,
      visibleToSeconds: tap2Release + FACEBOOK_TOUCH2_LINGER_SECONDS,
    },
  };
};

/** Resolved sheet state at one instant. */
export interface FacebookSheetState {
  /** Fraction risen; may pass 1 by the bounce (at most about 0.12 worth). */
  shown: number;
  /** translateY of the sheet in canvas px (positive = below its resting place). */
  offsetY: number;
  /** Vertical motion-blur length in px (0 below 1 px/frame, capped at 8). */
  blurPx: number;
}

/** Pure sheet state at `seconds`; `fps` only sets the previous-frame sample for the blur. */
export const facebookSheetStateAt = (
  layout: FacebookEndCardLayout,
  theme: Theme,
  tl: ShortEndCardTimeline,
  seconds: number,
  fps: number,
): FacebookSheetState => {
  const travel = theme.canvas.height - layout.sheet.y;
  const shownAt = (s: number): number => iosSpring(s - tl.resultStart, SPRING.SMOOTH, {bounce: FACEBOOK_SHEET_BOUNCE});
  const shown = shownAt(seconds);
  const offsetY = (1 - shown) * travel;
  const prevOffsetY = (1 - shownAt(seconds - 1 / fps)) * travel;
  const blur = blurFromVelocity({y: prevOffsetY}, {y: offsetY}, {max: FACEBOOK_SHEET_BLUR_CAP_PX});
  return {shown, offsetY, blurPx: blur.length};
};

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

/** Row items enter on a small, critically damped spring. */
const itemEnter = (seconds: number, start: number): {opacity: number; rise: number} => {
  const p = clamp01(iosSpring(seconds - start, SPRING.SNAPPY));
  return {opacity: p, rise: (1 - p) * ITEM_RISE};
};

export const FacebookEndCard: React.FC<FacebookEndCardProps> = ({
  frame,
  fps,
  theme,
  config,
  followLabel = 'Follow',
  commentPlaceholder = 'Write a comment...',
  pinnedText = 'Full video here',
  timeline = SHORT_END_CARD_TIMELINE.facebook,
}) => {
  const tl = timeline;
  const seconds = frame / fps;
  const u = unit(theme);
  const layout = facebookEndCardLayout(theme);
  const touch = facebookTouchProps(layout, tl);
  const ink = theme.colors.text.primary;
  const soft = theme.colors.text.secondary;
  const shade = theme.colors.background.deep;
  const grid = GRID * u;
  const pad = PANEL_PADDING * u;

  // Sheet presentation: one spring (bounce 0.12), blur on the sheet only.
  const sheet = facebookSheetStateAt(layout, theme, tl, seconds, fps);
  const sheetVisible = sheet.shown > 0;
  const blurStyle: CSSProperties = sheet.blurPx > 0 ? {filter: `url(#${SVG_FILTER_ID})`} : {};

  // Press feedback: tap 1 lives on the comment bar, tap 2 on the link (which is the morphing object).
  const tap1 = touchPointStateAt(touch.tap1, seconds);
  const tap2 = touchPointStateAt(touch.tap2, seconds);
  const barPress = tap1?.press ?? 0;
  const barScale = lerp(1, PRESS.scale, barPress);
  const barDim = tap1?.dim ?? 1;
  const linkPress = tap2?.press ?? 0;
  const linkScale = lerp(1, PRESS.scale, linkPress);
  const linkDim = tap2?.dim ?? 1;

  // One shared element: link rect -> thumbnail rect, with the card's own timing.
  const morphTiming = {
    frame,
    fps,
    fromRect: layout.link,
    toRect: layout.thumbnail,
    morphStartSeconds: tl.morphStart,
    morphEndSeconds: tl.morphEnd,
    settleSeconds: tl.settle,
  };
  const card = thumbnailCardState(morphTiming);
  const rect = card.rect;
  const linkRadius = Math.min(RADIUS.pill * u, layout.link.height / 2);
  const radius = lerp(linkRadius, RADIUS.thumbnail * u, card.progress);
  const right = theme.canvas.width - (rect.x + rect.width);
  const bottom = theme.canvas.height - (rect.y + rect.height);
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;

  // Row items, 60 ms apart; bar after the row; caption after the thumbnail settles.
  const avatar = itemEnter(seconds, tl.row1);
  const name = itemEnter(seconds, tl.row1 + FACEBOOK_ROW_STAGGER_SECONDS);
  const follow = itemEnter(seconds, tl.row1 + 2 * FACEBOOK_ROW_STAGGER_SECONDS);
  const barIn = itemEnter(seconds, tl.row2);
  const caption = itemEnter(seconds, tl.settle);
  const captionAvatar = itemEnter(seconds, tl.settle);
  const captionTitle = itemEnter(seconds, tl.settle + FACEBOOK_ROW_STAGGER_SECONDS);

  const labelStyle: CSSProperties = {
    color: ink,
    fontFamily: theme.fonts.body,
    fontSize: TYPE.uiLabelMinPx * u,
    fontWeight: TYPE.uiWeight.max,
    letterSpacing: `${TYPE.uiTrackingEm}em`,
    lineHeight: LABEL_LINE,
    whiteSpace: 'nowrap',
  };
  const bodyStyle: CSSProperties = {...labelStyle, fontWeight: TYPE.uiWeight.min, lineHeight: TEXT_LINE};

  const sheetRadius = px(theme, RADIUS.panel);
  const sheetElevation = theme.elevation?.e3;

  return (
    <div style={{position: 'absolute', inset: 0}}>
      {/* Hidden SVG filter: vertical-only blur for the moving sheet content. */}
      <svg width={0} height={0} style={{position: 'absolute'}} aria-hidden>
        <defs>
          <filter id={SVG_FILTER_ID} x="-5%" y="-20%" width="110%" height="140%">
            <feGaussianBlur stdDeviation={`0 ${sheet.blurPx / 2}`} />
          </filter>
        </defs>
      </svg>

      <PhonePanel
        frame={frame}
        fps={fps}
        theme={theme}
        inSeconds={tl.panelIn}
        rect={layout.panel}
        behindFromSeconds={tl.resultStart}
      >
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
              opacity: name.opacity,
              transform: `translateY(${name.rise}px)`,
            }}
          >
            {config.pageName}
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
              opacity: follow.opacity,
              transform: `translateY(${follow.rise}px)`,
            }}
          >
            {followLabel}
          </span>
        </div>

        <div
          style={{
            position: 'absolute',
            left: layout.bar.x,
            top: layout.bar.y,
            width: layout.bar.width,
            height: layout.bar.height,
            boxSizing: 'border-box',
            display: 'flex',
            alignItems: 'center',
            paddingLeft: 3 * grid,
            paddingRight: 3 * grid,
            borderRadius: RADIUS.pill * u,
            background: rgba(ink, BAR_FILL_OPACITY),
            transformOrigin: '50% 50%',
            opacity: barIn.opacity * barDim,
            transform: `translateY(${barIn.rise}px) scale(${barScale})`,
          }}
        >
          <span style={{...bodyStyle, color: soft, overflow: 'hidden', textOverflow: 'ellipsis'}}>
            {commentPlaceholder}
          </span>
        </div>
      </PhonePanel>

      {sheetVisible ? (
        <>
          {/* Comments sheet: glass tier "sheet"; blur only on its content, never on the glass itself. */}
          <div
            style={{
              position: 'absolute',
              left: layout.sheet.x,
              top: layout.sheet.y,
              width: layout.sheet.width,
              height: layout.sheet.height,
              borderRadius: sheetRadius,
              ...continuousCorners,
              boxShadow: sheetElevation ? elevationCss(sheetElevation, u) : 'none',
              transform: `translateY(${sheet.offsetY}px)`,
            }}
          >
            <Glass tier="sheet" theme={theme} radius={sheetRadius} width="100%" height="100%" style={continuousCorners}>
              <div style={{position: 'absolute', inset: 0, boxSizing: 'border-box', padding: pad, ...blurStyle}}>
                <div
                  style={{
                    position: 'absolute',
                    left: pad + layout.label.x,
                    top: pad + layout.label.y,
                    width: layout.label.width,
                    height: layout.label.height,
                    ...labelStyle,
                    color: soft,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {config.facebook.pinnedLabel}
                </div>
                <div
                  style={{
                    position: 'absolute',
                    left: pad + layout.text.x,
                    top: pad + layout.text.y,
                    width: layout.text.width,
                    height: layout.text.height,
                    ...bodyStyle,
                    whiteSpace: 'normal',
                    display: '-webkit-box',
                    WebkitBoxOrient: 'vertical',
                    WebkitLineClamp: FACEBOOK_COMMENT_MAX_LINES,
                    overflow: 'hidden',
                  }}
                >
                  {pinnedText}
                </div>
                <div
                  style={{
                    position: 'absolute',
                    left: pad + layout.caption.x,
                    top: pad + layout.caption.y,
                    width: layout.caption.width,
                    height: layout.caption.height,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 2 * grid,
                  }}
                >
                  <Img
                    src={config.avatarSrc}
                    style={{
                      width: layout.caption.height,
                      height: layout.caption.height,
                      borderRadius: '50%',
                      objectFit: 'cover',
                      flexShrink: 0,
                      opacity: captionAvatar.opacity,
                      transform: `translateY(${captionAvatar.rise}px)`,
                    }}
                  />
                  <span
                    style={{
                      ...labelStyle,
                      flex: 1,
                      minWidth: 0,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      opacity: Math.min(caption.opacity, captionTitle.opacity),
                      transform: `translateY(${captionTitle.rise}px)`,
                    }}
                  >
                    {config.longVideoTitle}
                  </span>
                </div>
              </div>
              {/* Hairline outer border at low opacity, like the base panel. */}
              <div
                aria-hidden
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: 'inherit',
                  ...continuousCorners,
                  boxShadow: `inset 0 0 0 ${GLASS.outerBorderWidthPx * u}px ${rgba(ink, GLASS.outerBorderOpacity)}`,
                  pointerEvents: 'none',
                }}
              />
            </Glass>
          </div>

          {/* The link, then the thumbnail: one clipped box that rides the sheet until it has settled. */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              clipPath: `inset(${rect.y}px ${right}px ${bottom}px ${rect.x}px round ${radius}px)`,
              transformOrigin: `${cx}px ${cy}px`,
              transform: `translateY(${sheet.offsetY}px) scale(${linkScale})`,
              opacity: linkDim,
              pointerEvents: 'none',
              ...blurStyle,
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
                paddingLeft: 3 * grid,
                paddingRight: 3 * grid,
                opacity: card.titleOpacity,
              }}
            >
              <span
                style={{
                  ...labelStyle,
                  color: theme.colors.accentText,
                  minWidth: 0,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {config.facebook.linkText}
              </span>
            </div>
          </div>
        </>
      ) : null}

      <TouchPoint frame={frame} fps={fps} theme={theme} {...touch.tap1} />
      <TouchPoint frame={frame} fps={fps} theme={theme} {...touch.tap2} />
    </div>
  );
};
