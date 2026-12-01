// src/kit/shorts/parts/contracts.ts
//
// TYPES ONLY. Prop contracts for the reusable `shorts` parts. No values, no
// defaults, no implementation. Every part is a pure function of time:
// it takes either `seconds`, or `frame` + `fps`, plus a `theme`. Nothing
// here reads the clock, global state or a renderer.

import type {Theme} from '../../tokens/types';
import type {EndCardHeadlineSegment} from '../config';

/** Time given as seconds from the start of the part's own run. */
export interface SecondsTimed {
  seconds: number;
}

/** Time given as a frame number plus the fps it is measured at. */
export interface FrameTimed {
  frame: number;
  fps: number;
}

/** Every part accepts the kit theme; colours, type and springs come from it. */
export interface Themed {
  theme: Theme;
}

/** A point in canvas coordinates. */
export interface Point {
  x: number;
  y: number;
}

/** Axis-aligned rect in canvas coordinates. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** One waypoint of the touch path: where it is, and when it is there. */
export interface TouchWaypoint {
  at: Point;
  seconds: number;
}

/** Floating touch target: glides along waypoints, hovers, presses, releases. */
export interface TouchPointProps extends FrameTimed, Themed {
  /** Ordered glide path; first waypoint is the entry position. */
  path: TouchWaypoint[];
  /** Seconds the target hovers on the last waypoint before the press. */
  hoverSeconds: number;
  /** Seconds at which the press begins and releases. */
  pressSeconds: number;
  releaseSeconds: number;
  /** Hide the target entirely outside this window (seconds). */
  visibleFromSeconds?: number;
  visibleToSeconds?: number;
}

/** Glass sheet that rises from the bottom and holds its content. */
export interface PhonePanelProps extends FrameTimed, Themed {
  /** Seconds at which the panel starts rising. */
  inSeconds: number;
  /** Optional seconds at which the panel starts leaving. */
  outSeconds?: number;
  /** Content is passed as children by the caller. */
  children?: unknown;
}

/** The long-video thumbnail the end card morphs into. */
export interface ThumbnailCardProps extends FrameTimed, Themed {
  /** Resolved by the video repo via `staticFile`. */
  src: string;
  title: string;
  durationLabel: string;
  /** Shared-element morph window, in seconds. */
  morphStartSeconds: number;
  morphEndSeconds: number;
  /** Rects the morph travels between. */
  fromRect: Rect;
  toRect: Rect;
  /** Seconds at which the thumbnail has fully settled. */
  settleSeconds: number;
}

/** Headline revealed word by word, with one hero word emphasised. */
export interface HeadlineWordsProps extends FrameTimed, Themed {
  words: EndCardHeadlineSegment[];
  /** Seconds at which the first word starts, and the stagger between words. */
  inSeconds: number;
  staggerSeconds: number;
}

/** Fade of the last frames into the Short's first frame, for a clean loop. */
export interface LoopFadeProps extends FrameTimed, Themed {
  /** Seconds at which the fade starts, and the total runtime. */
  fadeStartSeconds: number;
  totalSeconds: number;
  /** Colour of the Short's first frame. */
  loopTo: string;
}

/** Depth treatment of the parts: how strongly layers separate. */
export type DepthLevel = 'off' | 'subtle' | 'full';

/** Layered-elevation and parallax wrapper around a part. */
export interface DepthProps extends FrameTimed, Themed {
  level: DepthLevel;
  /** Elevation step, a key of `Theme.elevation` (e0..e4). */
  elevation?: 'e0' | 'e1' | 'e2' | 'e3' | 'e4';
  /** Seconds at which the lift to the elevation begins and ends. */
  liftFromSeconds?: number;
  liftToSeconds?: number;
}
