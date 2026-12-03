/**
 * Host depth stage (opt-in): pure helpers for the slow camera push and for where the "behind" layer (the big number)
 * sits so the figure's shoulder overlaps it. Seconds-based, fps-independent, no raw visual numbers (see tokens.ts).
 */
import type {CameraKeyframe} from '../camera/types';
import type {HostBeat, Presentation} from './config';
import {HOST_TOKENS} from './tokens';
import {HOST_LEAD_SECONDS, HOST_TOTAL_SECONDS} from './timing';

/** Figure box height in canvas px: same rule HostReaction uses (ratio of canvas height, capped by the free width). */
export const hostBoxHeight = (presentation: Presentation, width: number, height: number, sideMarginPx: number): number => {
  const isCutout = presentation === 'cutout';
  const ratio = isCutout ? HOST_TOKENS.cutoutHeightRatio : HOST_TOKENS.figureHeightRatio;
  const aspect = isCutout ? HOST_TOKENS.cutoutImageAspect : HOST_TOKENS.imageAspect;
  return Math.min(height * ratio, (width - 2 * sideMarginPx) / aspect);
};

const earliest = (beats: readonly HostBeat[]): HostBeat => beats.reduce((a, b) => (b.at < a.at ? b : a));
const latest = (beats: readonly HostBeat[]): HostBeat => beats.reduce((a, b) => (b.at > a.at ? b : a));

/**
 * Camera keyframes (seconds) for the slow push-in: identity until the first beat starts, then one ease-out segment to
 * `1 + cameraPush` at the end of the last beat, held after. The push is anchored at the bottom of the canvas (y shift
 * compensates the centre pivot) so a bottom-anchored figure does not slide off-frame. `designUnit` converts design px
 * (the pan token) to canvas px. Empty beats give no motion. Pure.
 * @example hostCameraKeyframes(beats, 1080, 1)
 */
export const hostCameraKeyframes = (beats: readonly HostBeat[], canvasHeight: number, designUnit: number): CameraKeyframe[] => {
  if (beats.length === 0) return [{t: 0, x: 0, y: 0, scale: 1}];
  const first = earliest(beats);
  const last = latest(beats);
  const start = first.at - HOST_LEAD_SECONDS;
  const end = last.at - HOST_LEAD_SECONDS + HOST_TOTAL_SECONDS;
  const scale = 1 + HOST_TOKENS.cameraPush;
  const toward = (first.side ?? 'right') === 'left' ? -1 : 1;
  return [
    {t: Math.max(0, start), x: 0, y: 0, scale: 1, ease: 'ios'},
    {t: end, x: toward * HOST_TOKENS.cameraPan * designUnit, y: (canvasHeight / 2) * (1 - 1 / scale), scale},
  ];
};

/** Canvas-px rectangle for the behind layer plus how its content sits inside. */
export interface HostBehindBox {
  left: number;
  top: number;
  width: number;
  height: number;
  /** 'toward' = content flush to the end nearest the figure (wide canvas); 'center' = centred (narrow canvas). */
  align: 'toward' | 'center';
  /** Which canvas side the figure is on (the one the box's inner end faces). */
  side: 'left' | 'right';
}

/**
 * Where the behind layer (the big number) goes. The content sits on the box bottom.
 * Wide canvas (free width beside the figure >= behindWideMinFree): the box runs from the far margin to a little past
 * the shoulder's inner edge, the number is flush toward the figure and its bottom edge dips just under the shoulder
 * line, so only the number's lower inner corner tucks behind the shoulder. The head/neck is never reached
 * (behindOverlapX stays under the head inset).
 * Narrow canvas (vertical: the figure fills the width, so the neck would cover the middle digits): no overlap, the
 * number sits just above the head (behindNarrowGap).
 * 'card' has no silhouette: the box top is the shoulder line, insets are 0, so wide canvases tuck under the card top edge.
 * Uses the first beat's side. Pure.
 */
export const hostBehindBox = (presentation: Presentation, sideOfFigure: 'left' | 'right', width: number, height: number, sideMarginPx: number, designUnit: number): HostBehindBox => {
  const T = HOST_TOKENS;
  const isCutout = presentation === 'cutout';
  const boxH = hostBoxHeight(presentation, width, height, sideMarginPx);
  const figW = boxH * (isCutout ? T.cutoutImageAspect : T.imageAspect);
  const bottomEdge = height + (isCutout ? T.cutoutBleed * designUnit : 0);
  const figTop = bottomEdge - boxH;
  const figLeft = sideOfFigure === 'left' ? sideMarginPx : width - sideMarginPx - figW;
  const inset = isCutout ? T.cutoutShoulderInset[sideOfFigure] : 0;
  const shoulderY = figTop + boxH * (isCutout ? T.cutoutShoulderTop : 0);
  // inner edge of the silhouette at the shoulder line, canvas x
  const innerX = sideOfFigure === 'right' ? figLeft + inset * figW : figLeft + figW - inset * figW;
  const free = sideOfFigure === 'right' ? innerX - sideMarginPx : width - sideMarginPx - innerX;
  const wide = free >= width * T.behindWideMinFree;
  const h = height * T.behindHeightRatio;
  if (wide) {
    const reach = T.behindOverlapX * figW;
    const bottom = shoulderY + T.behindOverlapY * boxH;
    const left = sideOfFigure === 'right' ? sideMarginPx : innerX - reach;
    const right = sideOfFigure === 'right' ? innerX + reach : width - sideMarginPx;
    return {left, top: bottom - h, width: right - left, height: h, align: 'toward', side: sideOfFigure};
  }
  const bottom = figTop - T.behindNarrowGap * designUnit;
  return {left: sideMarginPx, top: bottom - h, width: width - 2 * sideMarginPx, height: h, align: 'center', side: sideOfFigure};
};
