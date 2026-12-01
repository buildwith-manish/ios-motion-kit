/**
 * Short light flash that decays from frame `at`. Ported verbatim from PayRanked-video3 (branch
 * video-2-shorts, src/components/common.tsx).
 */
import React from 'react';
import {AbsoluteFill, interpolate} from 'remotion';
import {useDesignFrame} from './clock';

export const Flash: React.FC<{at: number; duration?: number; color?: string; peak?: number}> = ({at, duration = 8, color = '#ffffff', peak = 0.85}) => {
  const f = useDesignFrame();
  if (f < at) return null;
  const o = interpolate(f, [at, at + duration], [peak, 0], {extrapolateRight: 'clamp'});
  return <AbsoluteFill style={{background: color, opacity: o, pointerEvents: 'none'}} />;
};
