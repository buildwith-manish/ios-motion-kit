/** Pure scroll window for long rankings. Offsets are in rows (can be fractional mid-scroll). */
import {iosEase} from '../motion/ios';

export const MAX_VISIBLE_ROWS = 8;

export interface RankWindow {offset: number; visible: number}

/**
 * The window ends with the highlighted row centred (clamped at the list ends). It starts with that row on the bottom
 * edge and eases down, so the highlight is inside the window at every time. No highlight: stays at the top.
 */
export const rankWindow = (count: number, highlightIndex: number, time: number, options: {visible?: number; start?: number; duration?: number} = {}): RankWindow => {
  const visible = Math.max(1, Math.min(MAX_VISIBLE_ROWS, Math.floor(options.visible ?? MAX_VISIBLE_ROWS), count));
  if (highlightIndex < 0 || highlightIndex >= count) return {offset: 0, visible};
  const max = count - visible;
  const clamp = (v: number) => Math.max(0, Math.min(max, v));
  const from = clamp(highlightIndex - (visible - 1));
  const to = clamp(highlightIndex - Math.floor((visible - 1) / 2));
  const p = Math.max(0, Math.min(1, (time - (options.start ?? 0)) / (options.duration ?? 1.4)));
  return {offset: from + (to - from) * iosEase(p), visible};
};
