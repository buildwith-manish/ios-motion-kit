// src/kit/shorts/parts/TouchPoint.tsx
//
// Floating touch target. A translucent circle with a hairline edge and a
// layered soft shadow that tightens on press. No ripple rings.
//
// Motion (all in seconds, fps-parametric, pure function of `frame`):
//   glide    ease-out between waypoints (it slows into the target)
//   hover    the last `hoverSeconds` before the press, a small raise (2-3 %)
//   press    dim ~10 % and scale to PRESS.scale in ~0.1 s
//   release  spring back, response ~0.3 s; retargeted from the live press
//            value, so position and velocity never jump (release may begin
//            before the press finished settling)
//
// Every raw number comes from `../tokens`; colours come from the theme.

import React from 'react';
import {cubicBezier, retarget, sampleSpring, springWithVelocity} from '../../motion';
import {rgba} from '../../tokens/color';
import {px, shadowCss, unit} from '../../tokens/helpers';
import type {ShadowSpec} from '../../tokens/types';
import {GLASS, PRESS, SHADOW, TOUCH_POINT} from '../tokens';
import type {Point, TouchPointProps} from './contracts';

/** Press reaches its target in about this long (spring response, seconds). */
const PRESS_SECONDS = 0.1;
/** Release spring response, seconds. */
const RELEASE_SECONDS = 0.3;
/** Small restrained landing on release; overshoot stays well under 4 %. */
const RELEASE_BOUNCE = 0.08;
/** Pressed element dims about 10 % (spec: 8-12 %). */
const PRESS_DIM = 0.9;
/** Fade in / out of the whole target; exit is faster than enter (about 60 %). */
const FADE_IN_SECONDS = 0.15;
const FADE_OUT_SECONDS = 0.09;

/** Ease-out used for the glide: fast start, long soft landing. */
const glideEase = cubicBezier(0.16, 1, 0.3, 1);
/** Ease-out for the hover raise. */
const raiseEase = cubicBezier(0.25, 0.1, 0.25, 1);

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

/** Resolved, render-ready state of the touch point at one instant. */
export interface TouchPointState {
  position: Point;
  /** Final scale: raise while hovering, PRESS.scale while pressed. */
  scale: number;
  /** Opacity multiplier from the press dim (1 = undimmed). */
  dim: number;
  /** Opacity multiplier from visibility fades (0-1). */
  visibility: number;
  /** Press amount 0 (idle) .. 1 (fully pressed). */
  press: number;
  /** Contact-shadow geometry, tightened by the press. */
  contactBlurPx: number;
  contactOffsetYPx: number;
}

/** Position along the waypoint path at `seconds`: ease-out per segment, clamped at both ends. */
const positionAt = (path: TouchPointProps['path'], seconds: number): Point => {
  const first = path[0];
  if (seconds <= first.seconds) return first.at;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    if (seconds <= b.seconds) {
      const span = b.seconds - a.seconds;
      const k = span > 0 ? glideEase(clamp01((seconds - a.seconds) / span)) : 1;
      return {x: lerp(a.at.x, b.at.x, k), y: lerp(a.at.y, b.at.y, k)};
    }
  }
  return path[path.length - 1].at;
};

/** Press amount 0..1: a fast spring in, retargeted (velocity kept) to a slower spring out. */
const pressAt = (pressSeconds: number, releaseSeconds: number, seconds: number): number => {
  if (seconds <= pressSeconds) return 0;
  const down = springWithVelocity(0, {start: pressSeconds, from: 0, to: 1, response: PRESS_SECONDS});
  if (seconds < releaseSeconds) return sampleSpring(down, seconds).value;
  const up = retarget(down, releaseSeconds, 0, {response: RELEASE_SECONDS, bounce: RELEASE_BOUNCE});
  return sampleSpring(up, seconds).value;
};

/** Pure state of the touch point at a given time in seconds. Returns null when there is no path. */
export const touchPointStateAt = (props: Omit<TouchPointProps, 'frame' | 'fps' | 'theme'>, seconds: number): TouchPointState | null => {
  const {path, hoverSeconds, pressSeconds, releaseSeconds, visibleFromSeconds, visibleToSeconds} = props;
  if (path.length === 0) return null;

  const position = positionAt(path, seconds);

  // Idle -> touched raise (2-3 %) across the hover window, held until the press.
  const raiseTarget = (PRESS.raiseScaleMin + PRESS.raiseScaleMax) / 2;
  const hoverK = hoverSeconds > 0 ? raiseEase(clamp01((seconds - (pressSeconds - hoverSeconds)) / hoverSeconds)) : seconds >= pressSeconds ? 1 : 0;
  const raised = lerp(1, raiseTarget, hoverK);

  const press = pressAt(pressSeconds, releaseSeconds, seconds);
  const scale = lerp(raised, PRESS.scale, press);
  const dim = lerp(1, PRESS_DIM, press);

  const fadeIn = visibleFromSeconds === undefined ? 1 : clamp01((seconds - visibleFromSeconds) / FADE_IN_SECONDS);
  const fadeOut = visibleToSeconds === undefined ? 1 : clamp01((visibleToSeconds - seconds) / FADE_OUT_SECONDS);

  return {
    position,
    scale,
    dim,
    visibility: fadeIn * fadeOut,
    press,
    contactBlurPx: lerp(SHADOW.contact.blurPx, SHADOW.pressContactBlurPx, press),
    contactOffsetYPx: lerp(SHADOW.contact.offsetYPx, SHADOW.pressContactOffsetYPx, press),
  };
};

export const TouchPoint: React.FC<TouchPointProps> = ({frame, fps, theme, ...rest}) => {
  const seconds = frame / fps;
  const state = touchPointStateAt(rest, seconds);
  if (!state || state.visibility <= 0) return null;

  const u = unit(theme);
  const diameter = px(theme, TOUCH_POINT.diameterPx);
  const pill = theme.glass.pill;

  // Shadow ink comes from the theme's glass shadows; geometry comes from SHADOW.
  const ambient: ShadowSpec = {
    x: 0,
    y: SHADOW.ambient.offsetYPx,
    blur: SHADOW.ambient.blurPx,
    spread: SHADOW.ambient.spreadPx,
    color: pill.shadowWide.color,
  };
  const contact: ShadowSpec = {
    x: 0,
    y: state.contactOffsetYPx,
    blur: state.contactBlurPx,
    spread: SHADOW.contact.spreadPx,
    color: pill.shadowTight.color,
  };

  return (
    <div
      style={{
        position: 'absolute',
        left: state.position.x - diameter / 2,
        top: state.position.y - diameter / 2,
        width: diameter,
        height: diameter,
        borderRadius: '50%',
        boxSizing: 'border-box',
        background: `linear-gradient(135deg, ${pill.fillFrom}, ${pill.fillTo})`,
        border: `${GLASS.outerBorderWidthPx * u}px solid ${rgba(theme.colors.text.primary, TOUCH_POINT.hairlineOpacity)}`,
        boxShadow: `${shadowCss(ambient, u)}, ${shadowCss(contact, u)}`,
        transform: `scale(${state.scale})`,
        opacity: state.visibility * state.dim,
        pointerEvents: 'none',
        willChange: 'transform, opacity',
      }}
    />
  );
};
