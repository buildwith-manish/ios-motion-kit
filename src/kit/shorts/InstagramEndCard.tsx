// src/kit/shorts/InstagramEndCard.tsx
//
// Instagram variant of the Short end card (spec s7 item 3, s9 timeline).
//
//   0.55  profile: avatar, handle + name, two buttons, each 60 ms after the last
//   0.63  bio lines, then the bio link (60 ms later)
//   1.30  touch glides in to the bio link, hovers 0.15 s, presses at 2.10, releases
//   2.25  tap 1: the Links sheet rises (bounce 0.12, the only overshoot); the card
//         behind it dims to about 70 % and scales down about 4 %; the sheet
//         content gets a short vertical motion blur while it moves
//   2.25  the touch lifts off the link and glides to row 2 of the sheet
//   2.85  tap 2 presses row 2 (the page opens 0.1 s later, to 3.10)
//   2.95  the in-app page rises over the sheet (one spring, no bounce, to 3.10); the
//         sheet fades and dims, the page content fades in (60 ms apart)
//   3.10  the page scrolls to the newest video (fast start, long decay, tiny rubber-band);
//         vertical motion blur on the scrolling content only; the card drifts 1.5 % on hold
//
// Constants, pure layout, touch paths, sheet state, the pure scroll physics
// (spec principle 12), the pure page state and the render of the profile, the
// Links sheet and the in-app page with the "Latest video" card.
//
// Pure function of `frame` + `fps`; every time is in seconds and comes from
// `SHORT_END_CARD_TIMELINE.instagram`. Every raw number comes from `./tokens`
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
import {TouchPoint, touchPointStateAt} from './parts/TouchPoint';
import type {Point, Rect, TouchPointProps} from './parts/contracts';
import {SHORT_END_CARD_TIMELINE} from './timing';
import type {ShortEndCardTimeline} from './timing';
import {GLASS, GRID, PANEL_PADDING, PRESS, RADIUS, ROW_HEIGHT, SAFE_ZONE, TYPE} from './tokens';

/** Children of the profile rows lag each other by this much (spec: 40-80 ms). */
export const INSTAGRAM_ROW_STAGGER_SECONDS = 0.06;

/** Tap 2 presses this long before the page starts to open (spec principle 6). */
export const INSTAGRAM_TAP2_LEAD_SECONDS = 0.1;

/** Touch 1 is gone this long after it releases; touch 2 takes over from the link. */
export const INSTAGRAM_TOUCH1_LINGER_SECONDS = 0.12;

/** Touch 2 fades out this long after it releases (it is gone as the page opens). */
export const INSTAGRAM_TOUCH2_LINGER_SECONDS = 0.25;

/** Sheet presentation may bounce up to 0.12; nothing else overshoots. */
export const INSTAGRAM_SHEET_BOUNCE = 0.12;

/** Motion blur on the sheet content: capped at 8 px (= one grid step). */
export const INSTAGRAM_SHEET_BLUR_CAP_PX = GRID;

/** At most this many bio lines are drawn. */
export const INSTAGRAM_BIO_MAX_LINES = 3;

/** Scroll physics (spec principle 12): decay per millisecond, rubber-band share of the travel, settle time. */
export const INSTAGRAM_SCROLL_DECAY_PER_MS = 0.998;
export const INSTAGRAM_SCROLL_RUBBER_FRACTION = 0.015;
export const INSTAGRAM_SCROLL_SETTLE_SECONDS = 0.3;

/** In-app page: height (a multiple of GRID, keeps the headline band above it clear) and the card's thumbnail ratio. */
export const INSTAGRAM_PAGE_HEIGHT = 120 * GRID;
export const INSTAGRAM_THUMB_ASPECT = 16 / 9;

/** Blur on the scrolling page content: capped at 8 px (= one grid step). */
export const INSTAGRAM_SCROLL_BLUR_CAP_PX = GRID;

/** The latest-video thumbnail drifts this much (scale) over the hold (principle 9: 1-2 %). */
export const INSTAGRAM_THUMB_DRIFT_SCALE = 0.015;

/** Page content (header, brand rows) fades in this far apart (spec: 40-80 ms). */
export const INSTAGRAM_PAGE_STAGGER_SECONDS = 0.06;

/** Line heights as multiples of the font size. */
const LABEL_LINE = 1.2;
const TEXT_LINE = 1.3;

/** Gaps on the 8 px grid. */
const ROW_GAP = 3 * GRID;
const SHEET_GAP_SMALL = 2 * GRID;

/** Small rise of the row items as they enter. */
const ITEM_RISE = 2 * GRID;

/** Button and row fills, as a share of the text colour. */
const BUTTON_FILL_OPACITY = 0.08;
const ROW_FILL_OPACITY = 0.06;

const SVG_FILTER_ID = 'kit-ig-sheet-motion-blur';
const SCROLL_FILTER_ID = 'kit-ig-scroll-motion-blur';

/** Continuous (squircle) corners where the renderer supports `corner-shape`; plain radius elsewhere. */
const continuousCorners = {cornerShape: 'squircle'} as CSSProperties;

/* ------------------------------------------------------------------ */
/* Scroll physics: pure, seconds-based                                  */
/* ------------------------------------------------------------------ */

const MS_PER_SECOND = 1000;

/** Rubber-band is a critically damped bump; settled to ~0.3 % of its peak after this many e-folds. */
const SETTLE_E_FOLDS = 6;

/** Exponential decay of the glide velocity, per second (0.998 per ms -> about 2.0 per s). */
const GLIDE_RATE = -Math.log(INSTAGRAM_SCROLL_DECAY_PER_MS) * MS_PER_SECOND;

/** Rubber-band stiffness (per second), from the settle time. */
const RUBBER_OMEGA = SETTLE_E_FOLDS / INSTAGRAM_SCROLL_SETTLE_SECONDS;

/**
 * Velocity (in travels per second) at which the glide meets the end. The
 * rubber-band bump `v * t * e^(-w t)` peaks at `v / (w e)`, so for a peak of
 * `INSTAGRAM_SCROLL_RUBBER_FRACTION` of the travel the glide must arrive with
 * `v = fraction * w * e`: position and velocity stay continuous at the end.
 */
const BOUNDARY_VELOCITY = INSTAGRAM_SCROLL_RUBBER_FRACTION * RUBBER_OMEGA * Math.E;

/** Share of the glide's asymptote still ahead at the end: solves `k q / (1 - q) = v`. */
const GLIDE_REMAINDER = BOUNDARY_VELOCITY / (GLIDE_RATE + BOUNDARY_VELOCITY);

/** Seconds the exponential glide takes to reach the end of the travel. */
export const INSTAGRAM_SCROLL_GLIDE_SECONDS = -Math.log(GLIDE_REMAINDER) / GLIDE_RATE;

/** Glide plus rubber-band: the whole scroll, in seconds. */
export const INSTAGRAM_SCROLL_TOTAL_SECONDS = INSTAGRAM_SCROLL_GLIDE_SECONDS + INSTAGRAM_SCROLL_SETTLE_SECONDS;

/** Asymptote of the glide, in travels (the glide covers `1 - remainder` of it). */
const GLIDE_AMPLITUDE = 1 / (1 - GLIDE_REMAINDER);

/** Scroll state at one instant. */
export interface InstagramScrollState {
  /** Fraction of the travel covered; passes 1 by at most the rubber-band share. */
  fraction: number;
  /** Distance scrolled in the same unit as `travel` (e.g. canvas px). */
  offset: number;
  /** Speed in `travel` units per second (positive = still scrolling forward). */
  velocity: number;
}

/**
 * Pure scroll at `seconds`: fast start, long exponential deceleration
 * (0.998 per ms), then a tiny rubber-band (about 1.5 % of the travel) that
 * settles in about 0.3 s. Before `startSeconds` it rests at 0.
 */
export const instagramScrollAt = (seconds: number, startSeconds: number, travel: number): InstagramScrollState => {
  const t = seconds - startSeconds;
  if (t <= 0) return {fraction: 0, offset: 0, velocity: 0};

  let fraction: number;
  let rate: number;
  if (t < INSTAGRAM_SCROLL_GLIDE_SECONDS) {
    const decay = Math.exp(-GLIDE_RATE * t);
    fraction = GLIDE_AMPLITUDE * (1 - decay);
    rate = GLIDE_AMPLITUDE * GLIDE_RATE * decay;
  } else {
    const tau = t - INSTAGRAM_SCROLL_GLIDE_SECONDS;
    const decay = Math.exp(-RUBBER_OMEGA * tau);
    fraction = 1 + BOUNDARY_VELOCITY * tau * decay;
    rate = BOUNDARY_VELOCITY * (1 - RUBBER_OMEGA * tau) * decay;
  }
  return {fraction, offset: fraction * travel, velocity: rate * travel};
};

/* ------------------------------------------------------------------ */
/* Props and pure layout                                                */
/* ------------------------------------------------------------------ */

/** Props: the placeholder config subset this variant needs, plus time. */
export interface InstagramEndCardProps {
  frame: number;
  fps: number;
  theme: Theme;
  config: Pick<
    EndCardConfig,
    'avatarSrc' | 'thumbnailSrc' | 'longVideoTitle' | 'durationLabel' | 'instagram'
  >;
  /** Label of the two profile buttons. */
  primaryButtonLabel?: string;
  secondaryButtonLabel?: string;
  /** Title of the Links sheet. */
  linksTitle?: string;
  /** Label above the card and the badge on its thumbnail. */
  latestLabel?: string;
  newestLabel?: string;
  /** Defaults to the table in timing.ts. */
  timeline?: ShortEndCardTimeline;
}

/** All rects of the card in canvas coordinates (children are relative to their padded box). */
export interface InstagramEndCardLayout {
  panel: Rect;
  /** Profile blocks, relative to the panel's padded inner box. */
  avatar: Rect;
  identity: Rect;
  primary: Rect;
  secondary: Rect;
  bio: Rect;
  link: Rect;
  /** Links sheet. */
  sheet: Rect;
  /** Sheet blocks, relative to the sheet's padded inner box. */
  title: Rect;
  row1: Rect;
  row2: Rect;
  /** Where touch 1 enters, where it taps the bio link, where touch 2 taps row 2. */
  touchFrom: Point;
  linkCenter: Point;
  row2Center: Point;
  /** In-app page rect in canvas coordinates (inside the safe zone, over the card). */
  page: Rect;
  /** Fixed header, relative to the page's own box: close button and title. */
  closeButton: Rect;
  pageTitle: Rect;
  /** Scrolling viewport below the header, relative to the page's own box. */
  pageViewport: Rect;
  /** Scrolling content, relative to the viewport's padded box (x from the page padding), unscrolled. */
  brandAvatar: Rect;
  brandName: Rect;
  chip: Rect;
  tagline: Rect;
  subscribe: Rect;
  /** Empty space that keeps the card below the fold. */
  spacer: Rect;
  latestLabel: Rect;
  card: Rect;
  /** Card parts, relative to the card. */
  thumb: Rect;
  badge: Rect;
  cardTitle: Rect;
  /** Distance that brings the whole card into view, in canvas px. */
  scrollTravel: number;
}

/** Pure layout, derived only from the shorts tokens and the theme's unit. */
export const instagramEndCardLayout = (
  theme: Theme,
  bioLineCount: number = INSTAGRAM_BIO_MAX_LINES,
): InstagramEndCardLayout => {
  const u = unit(theme);
  const pad = PANEL_PADDING * u;
  const rowHeight = ROW_HEIGHT * u;
  const gap = ROW_GAP * u;
  const small = SHEET_GAP_SMALL * u;
  const labelPx = TYPE.uiLabelMinPx * u;
  const lines = Math.max(0, Math.min(bioLineCount, INSTAGRAM_BIO_MAX_LINES));

  const panelWidth = (SAFE_ZONE.x[1] - SAFE_ZONE.x[0] - 2 * PANEL_PADDING) * u;
  const innerWidth = panelWidth - 2 * pad;
  const x = (SAFE_ZONE.x[0] + PANEL_PADDING) * u;
  const bottom = SAFE_ZONE.y[1] * u;

  // Profile: avatar + identity, two buttons, bio lines, bio link.
  const avatarSize = 2 * rowHeight;
  const avatar: Rect = {x: 0, y: 0, width: avatarSize, height: avatarSize};
  const identityX = avatarSize + small;
  const identity: Rect = {x: identityX, y: 0, width: innerWidth - identityX, height: avatarSize};
  const buttonsTop = avatarSize + gap;
  const buttonWidth = (innerWidth - small) / 2;
  const primary: Rect = {x: 0, y: buttonsTop, width: buttonWidth, height: rowHeight};
  const secondary: Rect = {x: buttonWidth + small, y: buttonsTop, width: buttonWidth, height: rowHeight};
  const bioTop = buttonsTop + rowHeight + gap;
  const bio: Rect = {x: 0, y: bioTop, width: innerWidth, height: lines * labelPx * TEXT_LINE};
  const linkTop = bio.y + bio.height + (lines > 0 ? small : 0);
  const link: Rect = {x: 0, y: linkTop, width: innerWidth / 2, height: labelPx * LABEL_LINE};

  const panelHeight = 2 * pad + link.y + link.height;
  const panel: Rect = {x, y: bottom - panelHeight, width: panelWidth, height: panelHeight};

  // Links sheet: title, then two rows.
  const title: Rect = {x: 0, y: 0, width: innerWidth, height: labelPx * LABEL_LINE};
  const rowsTop = title.height + small;
  const row1: Rect = {x: 0, y: rowsTop, width: innerWidth, height: rowHeight};
  const row2: Rect = {x: 0, y: rowsTop + rowHeight + small, width: innerWidth, height: rowHeight};
  const sheetHeight = 2 * pad + row2.y + row2.height;
  const sheet: Rect = {x, y: bottom - sheetHeight, width: panelWidth, height: sheetHeight};

  // In-app page: bottom-aligned with the panel, header fixed, content scrolls below it.
  const pageHeight = INSTAGRAM_PAGE_HEIGHT * u;
  const page: Rect = {x, y: bottom - pageHeight, width: panelWidth, height: pageHeight};
  const closeButton: Rect = {x: pad, y: pad, width: rowHeight, height: rowHeight};
  const pageTitle: Rect = {x: pad + rowHeight + small, y: pad, width: innerWidth - 2 * (rowHeight + small), height: rowHeight};
  const viewportTop = pad + rowHeight + gap;
  const pageViewport: Rect = {x: 0, y: viewportTop, width: panelWidth, height: pageHeight - viewportTop};

  const brandAvatar: Rect = {x: 0, y: gap, width: avatarSize, height: avatarSize};
  const brandName: Rect = {x: avatarSize + small, y: gap, width: innerWidth - avatarSize - small, height: avatarSize};
  const chipHeight = 5 * GRID * u;
  const chip: Rect = {x: 0, y: brandAvatar.y + avatarSize + gap, width: innerWidth / 3, height: chipHeight};
  const tagline: Rect = {x: 0, y: chip.y + chipHeight + small, width: innerWidth, height: 2 * labelPx * TEXT_LINE};
  const subscribe: Rect = {x: 0, y: tagline.y + tagline.height + gap, width: innerWidth, height: rowHeight};
  const subscribeBottom = subscribe.y + subscribe.height;
  // The label of the latest-video card starts exactly at the fold (bottom of the viewport).
  const foldY = pageViewport.height;
  const spacer: Rect = {x: 0, y: subscribeBottom, width: innerWidth, height: Math.max(0, foldY - subscribeBottom)};
  const latestLabel: Rect = {x: 0, y: foldY, width: innerWidth, height: labelPx * LABEL_LINE};
  const thumbHeight = innerWidth / INSTAGRAM_THUMB_ASPECT;
  const cardTitleHeight = 2 * labelPx * TEXT_LINE;
  const card: Rect = {
    x: 0,
    y: latestLabel.y + latestLabel.height + small,
    width: innerWidth,
    height: thumbHeight + small + cardTitleHeight,
  };
  const thumb: Rect = {x: 0, y: 0, width: innerWidth, height: thumbHeight};
  const badge: Rect = {x: small, y: small, width: innerWidth / 5, height: chipHeight};
  const cardTitle: Rect = {x: 0, y: thumbHeight + small, width: innerWidth, height: cardTitleHeight};
  // Card (with the bottom padding) ends at the bottom of the viewport.
  const scrollTravel = card.y + card.height + pad - foldY;

  return {
    panel,
    avatar,
    identity,
    primary,
    secondary,
    bio,
    link,
    sheet,
    title,
    row1,
    row2,
    touchFrom: {x: panel.x + panelWidth - pad, y: panel.y + panelHeight - pad},
    linkCenter: {x: panel.x + pad + link.x + link.width / 2, y: panel.y + pad + link.y + link.height / 2},
    row2Center: {x: sheet.x + pad + row2.x + row2.width / 2, y: sheet.y + pad + row2.y + row2.height / 2},
    page,
    closeButton,
    pageTitle,
    pageViewport,
    brandAvatar,
    brandName,
    chip,
    tagline,
    subscribe,
    spacer,
    latestLabel,
    card,
    thumb,
    badge,
    cardTitle,
    scrollTravel,
  };
};

/* ------------------------------------------------------------------ */
/* Touch, sheet, page window: pure                                      */
/* ------------------------------------------------------------------ */

/** Touch paths and press timing for the two taps, from the timeline. */
export interface InstagramTouchProps {
  tap1: Omit<TouchPointProps, 'frame' | 'fps' | 'theme'>;
  tap2: Omit<TouchPointProps, 'frame' | 'fps' | 'theme'>;
}

export const instagramTouchProps = (layout: InstagramEndCardLayout, tl: ShortEndCardTimeline): InstagramTouchProps => {
  const hoverSeconds = tl.press - tl.hover;
  // Spec: "press row 2 about 2.85", so tap 2 presses as the page window opens.
  const tap2Press = tl.morphStart;
  const tap2Release = tap2Press + (tl.release - tl.press);
  return {
    tap1: {
      path: [
        {at: layout.touchFrom, seconds: tl.touchGlide},
        {at: layout.linkCenter, seconds: tl.hover},
      ],
      hoverSeconds,
      pressSeconds: tl.press,
      releaseSeconds: tl.release,
      visibleFromSeconds: tl.touchGlide,
      visibleToSeconds: tl.release + INSTAGRAM_TOUCH1_LINGER_SECONDS,
    },
    tap2: {
      // Lifts off the link as the sheet starts to rise, arrives a hover before the press.
      path: [
        {at: layout.linkCenter, seconds: tl.resultStart},
        {at: layout.row2Center, seconds: tap2Press - hoverSeconds},
      ],
      hoverSeconds,
      pressSeconds: tap2Press,
      releaseSeconds: tap2Release,
      visibleFromSeconds: tl.resultStart,
      visibleToSeconds: tap2Release + INSTAGRAM_TOUCH2_LINGER_SECONDS,
    },
  };
};

/** When the in-app page opens: 0.1 s after tap 2 starts, never before the press (principle 6). */
export const instagramPageOpenWindow = (tl: ShortEndCardTimeline): {start: number; end: number} => ({
  start: tl.morphStart + INSTAGRAM_TAP2_LEAD_SECONDS,
  end: tl.morphEnd,
});

/** Resolved sheet state at one instant. */
export interface InstagramSheetState {
  /** Fraction risen; may pass 1 by the bounce (at most about 0.12 worth). */
  shown: number;
  /** translateY of the sheet in canvas px (positive = below its resting place). */
  offsetY: number;
  /** Vertical motion-blur length in px (0 below 1 px/frame, capped at 8). */
  blurPx: number;
}

/** Pure sheet state at `seconds`; `fps` only sets the previous-frame sample for the blur. */
export const instagramSheetStateAt = (
  layout: InstagramEndCardLayout,
  theme: Theme,
  tl: ShortEndCardTimeline,
  seconds: number,
  fps: number,
): InstagramSheetState => {
  const travel = theme.canvas.height - layout.sheet.y;
  const shownAt = (s: number): number => iosSpring(s - tl.resultStart, SPRING.SMOOTH, {bounce: INSTAGRAM_SHEET_BOUNCE});
  const shown = shownAt(seconds);
  const offsetY = (1 - shown) * travel;
  const prevOffsetY = (1 - shownAt(seconds - 1 / fps)) * travel;
  const blur = blurFromVelocity({y: prevOffsetY}, {y: offsetY}, {max: INSTAGRAM_SHEET_BLUR_CAP_PX});
  return {shown, offsetY, blurPx: blur.length};
};

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

/** Resolved page state at one instant. */
export interface InstagramPageState {
  /** Page open progress: one critically damped spring over the open window (no bounce). */
  open: number;
  /** translateY of the page in canvas px (positive = below its resting place). */
  offsetY: number;
  /** Opacity of the Links sheet (fades out as the page rises) and of the dim over it. */
  sheetOpacity: number;
  /** Fade-in of the fixed header and of the brand rows, in order: header, brand, chip, tagline, subscribe. */
  headerIn: number;
  brandIn: number;
  chipIn: number;
  taglineIn: number;
  subscribeIn: number;
  /** Scroll of the page content (fraction may pass 1 by the rubber-band). */
  scroll: InstagramScrollState;
  /** Vertical blur length of the scrolling content in px (0 below 1 px/frame, capped at 8). */
  blurPx: number;
  /** Scale of the thumbnail over the hold (1 to 1 + 1.5 %). */
  thumbScale: number;
}

/** Page rises a short distance while it fades in (the open window is only about 0.15 s long). */
const PAGE_RISE = 12 * GRID;

/** Pure page state at `seconds`; `fps` only sets the previous-frame sample for the blur. */
export const instagramPageStateAt = (
  layout: InstagramEndCardLayout,
  theme: Theme,
  tl: ShortEndCardTimeline,
  seconds: number,
  fps: number,
): InstagramPageState => {
  const u = unit(theme);
  const win = instagramPageOpenWindow(tl);
  // Critically damped spring whose response equals the window: ~98.6 % there at the end.
  const response = Math.max(win.end - win.start, 1 / fps);
  const open = clamp01(iosSpring(seconds - win.start, response));
  const fadeIn = (k: number): number =>
    clamp01(iosSpring(seconds - (win.start + k * INSTAGRAM_PAGE_STAGGER_SECONDS), SPRING.SNAPPY));

  const scrollAt = (s: number): InstagramScrollState => instagramScrollAt(s, tl.morphEnd, layout.scrollTravel);
  const scroll = scrollAt(seconds);
  const prev = scrollAt(seconds - 1 / fps);
  const blur = blurFromVelocity({y: prev.offset}, {y: scroll.offset}, {max: INSTAGRAM_SCROLL_BLUR_CAP_PX});

  // Drift over the hold: from the end of the open window to the loop fade, eased in and out.
  const driftSpan = Math.max(tl.loopFade - win.end, 1 / fps);
  const d = clamp01((seconds - win.end) / driftSpan);
  const thumbScale = 1 + INSTAGRAM_THUMB_DRIFT_SCALE * d * d * (3 - 2 * d);

  return {
    open,
    offsetY: (1 - open) * PAGE_RISE * u,
    sheetOpacity: 1 - open,
    headerIn: fadeIn(0),
    brandIn: fadeIn(1),
    chipIn: fadeIn(2),
    taglineIn: fadeIn(3),
    subscribeIn: fadeIn(4),
    scroll,
    blurPx: blur.length,
    thumbScale,
  };
};


/** Row items enter on a small, critically damped spring. */
const itemEnter = (seconds: number, start: number): {opacity: number; rise: number} => {
  const p = clamp01(iosSpring(seconds - start, SPRING.SNAPPY));
  return {opacity: p, rise: (1 - p) * ITEM_RISE};
};

/* ------------------------------------------------------------------ */
/* Component                                                            */
/* ------------------------------------------------------------------ */

export const InstagramEndCard: React.FC<InstagramEndCardProps> = ({
  frame,
  fps,
  theme,
  config,
  primaryButtonLabel = 'Follow',
  secondaryButtonLabel = 'Message',
  linksTitle = 'Links',
  latestLabel = 'Latest video',
  newestLabel = 'Newest',
  timeline = SHORT_END_CARD_TIMELINE.instagram,
}) => {
  const tl = timeline;
  const seconds = frame / fps;
  const u = unit(theme);
  const bioLines = config.instagram.bioLines.slice(0, INSTAGRAM_BIO_MAX_LINES);
  const layout = instagramEndCardLayout(theme, bioLines.length);
  const touch = instagramTouchProps(layout, tl);
  const ink = theme.colors.text.primary;
  const soft = theme.colors.text.secondary;
  const grid = GRID * u;
  const pad = PANEL_PADDING * u;

  // Sheet presentation: one spring (bounce 0.12), blur on the sheet content only.
  const sheet = instagramSheetStateAt(layout, theme, tl, seconds, fps);
  const sheetVisible = sheet.shown > 0;
  const blurStyle: CSSProperties = sheet.blurPx > 0 ? {filter: `url(#${SVG_FILTER_ID})`} : {};

  // In-app page: one spring, the sheet fades behind it; scroll blur on the scrolling content only.
  const page = instagramPageStateAt(layout, theme, tl, seconds, fps);
  const pageVisible = page.open > 0;
  const scrollBlurStyle: CSSProperties = page.blurPx > 0 ? {filter: `url(#${SCROLL_FILTER_ID})`} : {};

  // Press feedback: tap 1 lives on the bio link, tap 2 on row 2 of the sheet.
  const tap1 = touchPointStateAt(touch.tap1, seconds);
  const tap2 = touchPointStateAt(touch.tap2, seconds);
  const linkScale = lerp(1, PRESS.scale, tap1?.press ?? 0);
  const linkDim = tap1?.dim ?? 1;
  const row2Scale = lerp(1, PRESS.scale, tap2?.press ?? 0);
  const row2Dim = tap2?.dim ?? 1;

  // Profile items, 60 ms apart; bio after the row group; link after the bio.
  const stagger = INSTAGRAM_ROW_STAGGER_SECONDS;
  const avatarIn = itemEnter(seconds, tl.row1);
  const identityIn = itemEnter(seconds, tl.row1 + stagger);
  const primaryIn = itemEnter(seconds, tl.row1 + 2 * stagger);
  const secondaryIn = itemEnter(seconds, tl.row1 + 3 * stagger);
  const bioIn = itemEnter(seconds, tl.row2);
  const linkIn = itemEnter(seconds, tl.row2 + stagger);
  const sheetRowsIn = itemEnter(seconds, tl.resultStart + stagger);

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
  const buttonBase: CSSProperties = {
    ...labelStyle,
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.pill * u,
  };

  const sheetRadius = px(theme, RADIUS.panel);
  const sheetElevation = theme.elevation?.e3;

  const sheetRow = (rect: Rect, label: string, extra: CSSProperties): React.ReactNode => (
    <div
      style={{
        position: 'absolute',
        left: pad + rect.x,
        top: pad + rect.y,
        width: rect.width,
        height: rect.height,
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingLeft: 3 * grid,
        paddingRight: 3 * grid,
        borderRadius: RADIUS.card * u,
        background: rgba(ink, ROW_FILL_OPACITY),
        transformOrigin: '50% 50%',
        ...extra,
      }}
    >
      <span style={{...labelStyle, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis'}}>{label}</span>
      <span style={{...labelStyle, color: soft, flexShrink: 0}}>{'\u203A'}</span>
    </div>
  );

  return (
    <div style={{position: 'absolute', inset: 0}}>
      {/* Hidden SVG filter: vertical-only blur for the moving sheet content. */}
      <svg width={0} height={0} style={{position: 'absolute'}} aria-hidden>
        <defs>
          <filter id={SVG_FILTER_ID} x="-5%" y="-20%" width="110%" height="140%">
            <feGaussianBlur stdDeviation={`0 ${sheet.blurPx / 2}`} />
          </filter>
          <filter id={SCROLL_FILTER_ID} x="-5%" y="-20%" width="110%" height="140%">
            <feGaussianBlur stdDeviation={`0 ${page.blurPx / 2}`} />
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
        <Img
          src={config.avatarSrc}
          style={{
            position: 'absolute',
            left: layout.avatar.x,
            top: layout.avatar.y,
            width: layout.avatar.width,
            height: layout.avatar.height,
            borderRadius: '50%',
            objectFit: 'cover',
            opacity: avatarIn.opacity,
            transform: `translateY(${avatarIn.rise}px)`,
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: layout.identity.x,
            top: layout.identity.y,
            width: layout.identity.width,
            height: layout.identity.height,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            opacity: identityIn.opacity,
            transform: `translateY(${identityIn.rise}px)`,
          }}
        >
          <span style={{...labelStyle, overflow: 'hidden', textOverflow: 'ellipsis'}}>{config.instagram.handle}</span>
          <span style={{...bodyStyle, color: soft, overflow: 'hidden', textOverflow: 'ellipsis'}}>
            {config.instagram.name}
          </span>
        </div>

        <div
          style={{
            ...buttonBase,
            position: 'absolute',
            left: layout.primary.x,
            top: layout.primary.y,
            width: layout.primary.width,
            height: layout.primary.height,
            color: theme.colors.onAccent,
            background: theme.colors.accent,
            opacity: primaryIn.opacity,
            transform: `translateY(${primaryIn.rise}px)`,
          }}
        >
          {primaryButtonLabel}
        </div>
        <div
          style={{
            ...buttonBase,
            position: 'absolute',
            left: layout.secondary.x,
            top: layout.secondary.y,
            width: layout.secondary.width,
            height: layout.secondary.height,
            background: rgba(ink, BUTTON_FILL_OPACITY),
            opacity: secondaryIn.opacity,
            transform: `translateY(${secondaryIn.rise}px)`,
          }}
        >
          {secondaryButtonLabel}
        </div>

        <div
          style={{
            position: 'absolute',
            left: layout.bio.x,
            top: layout.bio.y,
            width: layout.bio.width,
            height: layout.bio.height,
            opacity: bioIn.opacity,
            transform: `translateY(${bioIn.rise}px)`,
          }}
        >
          {bioLines.map((line, i) => (
            <div key={i} style={{...bodyStyle, overflow: 'hidden', textOverflow: 'ellipsis'}}>
              {line}
            </div>
          ))}
        </div>

        <div
          style={{
            position: 'absolute',
            left: layout.link.x,
            top: layout.link.y,
            width: layout.link.width,
            height: layout.link.height,
            transformOrigin: '0% 50%',
            opacity: linkIn.opacity * linkDim,
            transform: `translateY(${linkIn.rise}px) scale(${linkScale})`,
          }}
        >
          <span
            style={{
              ...labelStyle,
              color: theme.colors.accentText,
              display: 'block',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {config.instagram.linkText}
          </span>
        </div>
      </PhonePanel>

      {sheetVisible ? (
        /* Links sheet: glass tier "sheet"; blur only on its content, never on the glass itself. */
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
            opacity: page.sheetOpacity,
          }}
        >
          <Glass tier="sheet" theme={theme} radius={sheetRadius} width="100%" height="100%" style={continuousCorners}>
            <div style={{position: 'absolute', inset: 0, boxSizing: 'border-box', padding: pad, ...blurStyle}}>
              <div
                style={{
                  position: 'absolute',
                  left: pad + layout.title.x,
                  top: pad + layout.title.y,
                  width: layout.title.width,
                  height: layout.title.height,
                  ...labelStyle,
                  color: soft,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {linksTitle}
              </div>
              {sheetRow(layout.row1, config.instagram.linkRows[0], {
                opacity: sheetRowsIn.opacity,
                transform: `translateY(${sheetRowsIn.rise}px)`,
              })}
              {sheetRow(layout.row2, config.instagram.linkRows[1], {
                opacity: sheetRowsIn.opacity * row2Dim,
                transform: `translateY(${sheetRowsIn.rise}px) scale(${row2Scale})`,
              })}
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
      ) : null}

      {pageVisible ? (
        /* In-app page: glass tier "sheet"; header fixed, content translated by -offset, blur on the content only. */
        <div
          style={{
            position: 'absolute',
            left: layout.page.x,
            top: layout.page.y,
            width: layout.page.width,
            height: layout.page.height,
            borderRadius: sheetRadius,
            ...continuousCorners,
            boxShadow: sheetElevation ? elevationCss(sheetElevation, u) : 'none',
            opacity: page.open,
            transform: `translateY(${page.offsetY}px)`,
          }}
        >
          <Glass tier="sheet" theme={theme} radius={sheetRadius} width="100%" height="100%" style={continuousCorners}>
            {/* Fixed header: close button + title. */}
            <div
              style={{
                position: 'absolute',
                left: layout.closeButton.x,
                top: layout.closeButton.y,
                width: layout.closeButton.width,
                height: layout.closeButton.height,
                ...buttonBase,
                borderRadius: '50%',
                background: rgba(ink, BUTTON_FILL_OPACITY),
                opacity: page.headerIn,
              }}
            >
              {'\u00D7'}
            </div>
            <div
              style={{
                position: 'absolute',
                left: layout.pageTitle.x,
                top: layout.pageTitle.y,
                width: layout.pageTitle.width,
                height: layout.pageTitle.height,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: page.headerIn,
              }}
            >
              <span style={{...labelStyle, overflow: 'hidden', textOverflow: 'ellipsis'}}>{config.instagram.pageTitle}</span>
            </div>

            {/* Scrolling viewport: clips the content below the header. */}
            <div
              style={{
                position: 'absolute',
                left: layout.pageViewport.x,
                top: layout.pageViewport.y,
                width: layout.pageViewport.width,
                height: layout.pageViewport.height,
                overflow: 'hidden',
                borderRadius: `0 0 ${sheetRadius}px ${sheetRadius}px`,
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: pad,
                  top: 0,
                  width: layout.pageViewport.width - 2 * pad,
                  height: layout.card.y + layout.card.height,
                  transform: `translateY(${-page.scroll.offset}px)`,
                  ...scrollBlurStyle,
                }}
              >
                <Img
                  src={config.avatarSrc}
                  style={{
                    position: 'absolute',
                    left: layout.brandAvatar.x,
                    top: layout.brandAvatar.y,
                    width: layout.brandAvatar.width,
                    height: layout.brandAvatar.height,
                    borderRadius: '50%',
                    objectFit: 'cover',
                    opacity: page.brandIn,
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    left: layout.brandName.x,
                    top: layout.brandName.y,
                    width: layout.brandName.width,
                    height: layout.brandName.height,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    opacity: page.brandIn,
                  }}
                >
                  <span style={{...labelStyle, overflow: 'hidden', textOverflow: 'ellipsis'}}>{config.instagram.name}</span>
                  <span style={{...bodyStyle, color: soft, overflow: 'hidden', textOverflow: 'ellipsis'}}>
                    {config.instagram.handle}
                  </span>
                </div>
                <div
                  style={{
                    ...buttonBase,
                    position: 'absolute',
                    left: layout.chip.x,
                    top: layout.chip.y,
                    width: layout.chip.width,
                    height: layout.chip.height,
                    color: soft,
                    background: rgba(ink, ROW_FILL_OPACITY),
                    opacity: page.chipIn,
                  }}
                >
                  {config.instagram.chip}
                </div>
                <div
                  style={{
                    ...bodyStyle,
                    position: 'absolute',
                    left: layout.tagline.x,
                    top: layout.tagline.y,
                    width: layout.tagline.width,
                    height: layout.tagline.height,
                    whiteSpace: 'normal',
                    overflow: 'hidden',
                    opacity: page.taglineIn,
                  }}
                >
                  {config.instagram.tagline}
                </div>
                <div
                  style={{
                    ...buttonBase,
                    position: 'absolute',
                    left: layout.subscribe.x,
                    top: layout.subscribe.y,
                    width: layout.subscribe.width,
                    height: layout.subscribe.height,
                    color: theme.colors.onAccent,
                    background: theme.colors.accent,
                    opacity: page.subscribeIn,
                  }}
                >
                  {config.instagram.subscribeLabel}
                </div>

                {/* Below the fold: label, then the card (thumbnail, badge, title). */}
                <div
                  style={{
                    ...labelStyle,
                    position: 'absolute',
                    left: layout.latestLabel.x,
                    top: layout.latestLabel.y,
                    width: layout.latestLabel.width,
                    height: layout.latestLabel.height,
                    color: soft,
                  }}
                >
                  {latestLabel}
                </div>
                <div
                  style={{
                    position: 'absolute',
                    left: layout.card.x,
                    top: layout.card.y,
                    width: layout.card.width,
                    height: layout.card.height,
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      left: layout.thumb.x,
                      top: layout.thumb.y,
                      width: layout.thumb.width,
                      height: layout.thumb.height,
                      overflow: 'hidden',
                      borderRadius: RADIUS.thumbnail * u,
                    }}
                  >
                    <Img
                      src={config.thumbnailSrc}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        transform: `scale(${page.thumbScale})`,
                      }}
                    />
                  </div>
                  <div
                    style={{
                      ...buttonBase,
                      position: 'absolute',
                      left: layout.badge.x,
                      top: layout.badge.y,
                      width: layout.badge.width,
                      height: layout.badge.height,
                      color: theme.colors.onAccent,
                      background: theme.colors.accent,
                    }}
                  >
                    {newestLabel}
                  </div>
                  <div
                    style={{
                      ...bodyStyle,
                      position: 'absolute',
                      left: layout.cardTitle.x,
                      top: layout.cardTitle.y,
                      width: layout.cardTitle.width,
                      height: layout.cardTitle.height,
                      whiteSpace: 'normal',
                      overflow: 'hidden',
                    }}
                  >
                    {config.longVideoTitle}
                  </div>
                </div>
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
      ) : null}

      <TouchPoint frame={frame} fps={fps} theme={theme} {...touch.tap1} />
      <TouchPoint frame={frame} fps={fps} theme={theme} {...touch.tap2} />
    </div>
  );
};
