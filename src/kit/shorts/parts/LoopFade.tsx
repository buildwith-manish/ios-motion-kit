// src/kit/shorts/parts/LoopFade.tsx
//
// Loop fade (spec §9 principle 15, §8 "Colour grade"): the final 0.4 s eases
// the whole card to the colour of the Short's first frame (`loopTo`), so the
// Short loops with no visible cut. Ease-in-out, monotonic, no overshoot, and
// no glow or flash. A pure function of `frame` + `fps`; every move is in
// seconds. Render it as the topmost sibling of the card.

import React from 'react';
import {AbsoluteFill} from 'remotion';
import {cubicBezier} from '../../motion/ios';
import type {LoopFadeProps} from './contracts';

/** Target length of the loop fade, in seconds (fade start 3.6 s of 4.0 s). */
export const LOOP_FADE_SECONDS = 0.4;

/** Ease-in-out. Both control y values stay inside 0..1, so it never overshoots. */
export const loopFadeEase: (x: number) => number = cubicBezier(0.42, 0, 0.58, 1);

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/**
 * Opacity of the `loopTo` overlay at `seconds`: 0 before the fade, eased to 1
 * at `totalSeconds`. The window runs from `fadeStartSeconds` to the runtime.
 */
export const loopFadeOpacity = (
  seconds: number,
  fadeStartSeconds: number,
  totalSeconds: number,
): number => {
  const span = totalSeconds - fadeStartSeconds;
  if (!(span > 0)) {
    return seconds >= totalSeconds ? 1 : 0;
  }
  return loopFadeEase(clamp01((seconds - fadeStartSeconds) / span));
};

/** Same as `loopFadeOpacity`, from a frame number and the fps it is measured at. */
export const loopFadeOpacityAtFrame = (
  frame: number,
  fps: number,
  fadeStartSeconds: number,
  totalSeconds: number,
): number => loopFadeOpacity(frame / fps, fadeStartSeconds, totalSeconds);

export const LoopFade: React.FC<LoopFadeProps> = ({
  frame,
  fps,
  fadeStartSeconds,
  totalSeconds,
  loopTo,
}) => {
  const opacity = loopFadeOpacityAtFrame(frame, fps, fadeStartSeconds, totalSeconds);
  if (opacity <= 0) {
    return null;
  }
  return (
    <AbsoluteFill
      style={{backgroundColor: loopTo, opacity, pointerEvents: 'none'}}
    />
  );
};
