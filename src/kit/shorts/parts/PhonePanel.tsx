// src/kit/shorts/parts/PhonePanel.tsx
//
// The sheet the end card is built on. Kit `Glass` sheet tier (translucent,
// backdrop blur + saturate, hairline top inner highlight, specular rim) plus
// a uniform hairline outer border, layered elevation shadows and continuous
// corners. Pure function of `frame` / `fps`.
//
// Motion (seconds):
//   rise    critically damped spring (SPRING.SMOOTH) from below the canvas
//   leave   faster than the rise (about 60 %)
//   behind  the "dimmed and scaled back" state used while another sheet
//           rises over this one: content to about 70 %, scale -4 %, on a
//           spring that is retargeted (velocity kept) when it ends.
//
// The dim is a dark overlay inside the panel, not an ancestor opacity, so
// the glass keeps its backdrop blur while dimmed.

import React from 'react';
import type {CSSProperties, ReactNode} from 'react';
import {Glass} from '../../glass/Glass';
import {SPRING, iosSpring, retarget, sampleSpring, springWithVelocity} from '../../motion';
import {rgba} from '../../tokens/color';
import {elevationCss, px, unit} from '../../tokens/helpers';
import {CANVAS, GLASS, PANEL_PADDING, RADIUS, SAFE_ZONE} from '../tokens';
import type {PhonePanelProps, Rect} from './contracts';

/** Content brightness while the panel is behind another sheet (about 70 %). */
const BEHIND_OPACITY = 0.7;
/** Scale of the panel while behind another sheet (-4 %). */
const BEHIND_SCALE = 0.96;
/** Leave is faster than enter (about 60 % of the rise). */
const LEAVE_RESPONSE_SECONDS = SPRING.SMOOTH * 0.6;
/** Coming forward again is also quicker than going back. */
const FORWARD_RESPONSE_SECONDS = SPRING.SMOOTH * 0.6;

/** Additive props beyond the shared contract; all optional. */
export interface PhonePanelExtraProps {
  /** Seconds at which the panel starts moving behind a rising sheet. */
  behindFromSeconds?: number;
  /** Seconds at which it comes forward again. Omit to stay behind. */
  behindToSeconds?: number;
  /** Panel rect in canvas coordinates. Default: the full safe zone. */
  rect?: Rect;
}

/** Default rect: the safe zone of the 1080x1920 canvas. */
const DEFAULT_RECT: Rect = {
  x: SAFE_ZONE.x[0],
  y: SAFE_ZONE.y[0],
  width: SAFE_ZONE.x[1] - SAFE_ZONE.x[0],
  height: SAFE_ZONE.y[1] - SAFE_ZONE.y[0],
};

/** Resolved panel state at one instant. */
export interface PhonePanelState {
  /** Fraction risen: 0 = fully below the canvas, 1 = in place. */
  shown: number;
  /** Behind amount: 0 = front, 1 = fully dimmed and scaled back. */
  behind: number;
  /** Panel scale (1 at front, BEHIND_SCALE fully behind). */
  scale: number;
  /** Alpha of the dark overlay that brings content down to BEHIND_OPACITY. */
  dimAlpha: number;
}

/** Pure panel state at `seconds`. */
export const phonePanelStateAt = (
  props: Pick<PhonePanelProps, 'inSeconds' | 'outSeconds'> & PhonePanelExtraProps,
  seconds: number,
): PhonePanelState => {
  const {inSeconds, outSeconds, behindFromSeconds, behindToSeconds} = props;

  const rise = iosSpring(seconds - inSeconds, SPRING.SMOOTH);
  const leave = outSeconds === undefined ? 0 : iosSpring(seconds - outSeconds, LEAVE_RESPONSE_SECONDS);
  const shown = Math.min(1, Math.max(0, rise * (1 - leave)));

  let behind = 0;
  if (behindFromSeconds !== undefined && seconds > behindFromSeconds) {
    const back = springWithVelocity(0, {start: behindFromSeconds, from: 0, to: 1, response: SPRING.SMOOTH});
    if (behindToSeconds !== undefined && seconds >= behindToSeconds) {
      const forward = retarget(back, behindToSeconds, 0, {response: FORWARD_RESPONSE_SECONDS});
      behind = sampleSpring(forward, seconds).value;
    } else {
      behind = sampleSpring(back, seconds).value;
    }
  }

  return {
    shown,
    behind,
    scale: 1 - (1 - BEHIND_SCALE) * behind,
    dimAlpha: (1 - BEHIND_OPACITY) * behind,
  };
};

/** Continuous (squircle) corners where the renderer supports `corner-shape`; plain radius elsewhere. */
const continuousCorners = {cornerShape: 'squircle'} as CSSProperties;

export const PhonePanel: React.FC<PhonePanelProps & PhonePanelExtraProps> = ({
  frame,
  fps,
  theme,
  inSeconds,
  outSeconds,
  behindFromSeconds,
  behindToSeconds,
  rect = DEFAULT_RECT,
  children,
}) => {
  const seconds = frame / fps;
  const state = phonePanelStateAt({inSeconds, outSeconds, behindFromSeconds, behindToSeconds}, seconds);
  if (state.shown <= 0) return null;

  const u = unit(theme);
  const radius = px(theme, RADIUS.panel);
  const travel = CANVAS.height - rect.y;
  const elevation = theme.elevation?.e3;

  return (
    <div
      style={{
        position: 'absolute',
        left: rect.x,
        top: rect.y,
        width: rect.width,
        height: rect.height,
        borderRadius: radius,
        ...continuousCorners,
        boxShadow: elevation ? elevationCss(elevation, u) : 'none',
        transform: `translateY(${(1 - state.shown) * travel}px) scale(${state.scale})`,
        transformOrigin: '50% 100%',
      }}
    >
      <Glass tier="sheet" theme={theme} radius={radius} width="100%" height="100%" style={continuousCorners}>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            boxSizing: 'border-box',
            padding: px(theme, PANEL_PADDING),
          }}
        >
          {children as ReactNode}
        </div>
        {/* Hairline outer border at low opacity. */}
        <div
          aria-hidden
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 'inherit',
            ...continuousCorners,
            boxShadow: `inset 0 0 0 ${GLASS.outerBorderWidthPx * u}px ${rgba(theme.colors.text.primary, GLASS.outerBorderOpacity)}`,
            pointerEvents: 'none',
          }}
        />
        {/* Behind state: dims everything inside to about 70 % without an ancestor opacity. */}
        {state.dimAlpha > 0.001 ? (
          <div
            aria-hidden
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: 'inherit',
              background: rgba(theme.colors.background.deep, state.dimAlpha),
              pointerEvents: 'none',
            }}
          />
        ) : null}
      </Glass>
    </div>
  );
};
