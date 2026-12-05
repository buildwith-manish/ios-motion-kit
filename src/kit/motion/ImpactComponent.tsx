import React from 'react';
import type {CSSProperties, ReactNode} from 'react';
import type {MotionTier} from '../transitions/types';
import {impactAt, impactIsEnabled, type ImpactOptions} from './impactMath';

export interface ImpactProps extends ImpactOptions {
  frame: number;
  fps: number;
  /** Seconds from the enclosing composition start. */
  at: number;
  /** Explicitly disable the effect. Default true. */
  enabled?: boolean;
  /** Resolved scene motion tier; calm disables the effect. */
  motionTier?: MotionTier;
  /** Optional box styles for layouts that need a full-canvas wrapper. */
  style?: CSSProperties;
  children?: ReactNode;
}

/** A transform-only wrapper for a deterministic, seconds-based haptic punch. */
export const Impact: React.FC<ImpactProps> = ({
  frame,
  fps,
  at,
  duration,
  amplitude,
  scalePct,
  shakePx,
  seed,
  enabled = true,
  motionTier,
  style,
  children,
}) => {
  if (!Number.isFinite(frame) || !Number.isFinite(fps) || fps <= 0) {
    throw new RangeError('Impact: frame and fps must be finite, and fps must be > 0');
  }
  if (!Number.isFinite(at)) throw new RangeError('Impact: at must be finite seconds');
  const state = impactIsEnabled(enabled, motionTier)
    ? impactAt(frame / fps, at, {duration, amplitude, scalePct, shakePx, seed})
    : {scale: 1, x: 0, y: 0};
  return (
    <div
      style={{
        display: 'inline-block',
        ...style,
        transform: `translate3d(${state.x}px, ${state.y}px, 0) scale(${state.scale})`,
        transformOrigin: style?.transformOrigin ?? 'center',
      }}
    >
      {children}
    </div>
  );
};
