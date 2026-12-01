// src/kit/shorts/parts/Depth.tsx
//
// Depth wrapper for one layer of the end card (spec §8 "Depth", §9 principles
// 11 and 13): background parallax, one shared slow drift and layered
// elevation. A pure function of `frame` + `fps`; every move is in seconds.
//
// Wrap the three layers (background, panel, floating target) as SIBLINGS, each
// in its own `Depth`. Never nest them: the drift would compound. All siblings
// read the same drift curve, so the card moves as one.

import React from 'react';
import {AbsoluteFill} from 'remotion';
import {elevationFilter, unit} from '../../tokens/helpers';
import type {ElevationSpec} from '../../tokens/types';
import {SHORT_END_SECONDS} from '../timing';
import type {DepthLevel, DepthProps} from './contracts';

/** Which of the three depth layers a wrapper holds. */
export type DepthLayer = 'background' | 'panel' | 'target';

/** Background travel as a share of the panel's travel (so also of its speed). */
export const DEPTH_PARALLAX_RATIO = 0.2;

/** The one shared drift: scale at the start and the end of the card. */
export const DEPTH_DRIFT = {from: 1, to: 1.015} as const;

/** Share of the spec motion applied at each level; 'full' is the spec value. */
export const DEPTH_LEVEL_STRENGTH: Readonly<Record<DepthLevel, number>> = {
  off: 0,
  subtle: 0.5,
  full: 1,
};

export type DepthComponentProps = DepthProps & {
  /** Defaults to 'panel'. */
  layer?: DepthLayer;
  /**
   * The panel's current vertical offset from rest, in canvas units (positive is
   * below rest). Read by the background layer only.
   */
  panelOffsetY?: number;
  /**
   * The largest |panelOffsetY| over the card. The background bleeds past the
   * top and bottom by its share of this, so parallax never exposes an edge.
   */
  panelTravelY?: number;
  /** Runtime the drift spans, in seconds. Defaults to the end card runtime. */
  totalSeconds?: number;
  children?: React.ReactNode;
};

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** Shared drift scale at `seconds`: linear over the card, held at both ends. */
export const depthDriftScale = (
  seconds: number,
  level: DepthLevel = 'full',
  totalSeconds: number = SHORT_END_SECONDS,
): number => {
  const progress = totalSeconds > 0 ? clamp01(seconds / totalSeconds) : 0;
  return 1 + (DEPTH_DRIFT.from - 1 + (DEPTH_DRIFT.to - DEPTH_DRIFT.from) * progress) * DEPTH_LEVEL_STRENGTH[level];
};

/**
 * Background offset for a panel offset. It is proportional to the panel's
 * position, so it moves at the same share of the panel's speed at every instant.
 */
export const depthParallaxOffset = (panelOffsetY: number, level: DepthLevel = 'full'): number =>
  panelOffsetY * DEPTH_PARALLAX_RATIO * DEPTH_LEVEL_STRENGTH[level];

/**
 * Lift progress (0-1) at `seconds`, smoothstep between `fromSeconds` and
 * `toSeconds`. No `fromSeconds` means already lifted; no `toSeconds` (or an
 * empty window) means a step at `fromSeconds`.
 */
export const depthLiftProgress = (seconds: number, fromSeconds?: number, toSeconds?: number): number => {
  if (fromSeconds === undefined) return 1;
  if (toSeconds === undefined || toSeconds <= fromSeconds) return seconds >= fromSeconds ? 1 : 0;
  const t = clamp01((seconds - fromSeconds) / (toSeconds - fromSeconds));
  return t * t * (3 - 2 * t);
};

/** Shadow geometry grows with the lift: offsets and blur scale together. */
const liftFilter = (spec: ElevationSpec | undefined, scale: number, progress: number): string | undefined => {
  if (!spec || spec.shadows.length === 0 || progress <= 0) return undefined;
  return elevationFilter(spec, scale * progress);
};

export const Depth: React.FC<DepthComponentProps> = ({
  frame,
  fps,
  theme,
  level,
  elevation,
  liftFromSeconds,
  liftToSeconds,
  layer = 'panel',
  panelOffsetY = 0,
  panelTravelY = 0,
  totalSeconds = SHORT_END_SECONDS,
  children,
}) => {
  const seconds = fps > 0 ? frame / fps : 0;
  const isBackground = layer === 'background';
  const scale = depthDriftScale(seconds, level, totalSeconds);
  const offsetY = isBackground ? depthParallaxOffset(panelOffsetY, level) : 0;
  const bleed = isBackground ? Math.abs(depthParallaxOffset(panelTravelY, level)) : 0;

  // A CSS filter on a parent stops a child's backdrop blur from seeing the
  // layers behind it, so `filter` is set only when a shadow is actually drawn.
  // Leave `elevation` unset around glass that carries its own shadow.
  const filter =
    level === 'off' || isBackground || !elevation
      ? undefined
      : liftFilter(
          theme.elevation?.[elevation],
          unit(theme) * DEPTH_LEVEL_STRENGTH[level],
          depthLiftProgress(seconds, liftFromSeconds, liftToSeconds),
        );

  return (
    <AbsoluteFill
      style={{
        top: -bleed,
        bottom: -bleed,
        height: 'auto',
        transform: `translateY(${offsetY}px) scale(${scale})`,
        transformOrigin: 'center center',
        filter,
        // Full-frame wrappers must not block the layers beneath in Studio.
        pointerEvents: 'none',
      }}
    >
      {children}
    </AbsoluteFill>
  );
};
