/**
 * Pure motion for SegmentBar. Time is in seconds. No React, no theme.
 * Non-hero segments grow with staggered iOS springs (never linear); the hero starts after the last of them and lands
 * with the shared hero rubber-band (`SPRING_PRESETS.hero`). The overshoot is capped, so the hero never draws past its
 * rect except by the overshoot itself, then it settles on exactly 1.
 */
import {iosSpring, SPRING_PRESETS} from '../motion';

/** Delay between one segment's start and the next, seconds. */
export const SEGMENT_STAGGER = 0.09;
/** Spring response of the non-hero segments, seconds. */
export const SEGMENT_RESPONSE = 0.6;
/** Largest progress the hero may reach (1 + this), so the rubber-band stays small. */
export const HERO_MAX_OVERSHOOT = 0.12;
/** After this long past its start the hero spring has settled on 1 (response 0.8, bounce 0.15). */
export const HERO_SETTLE_SECONDS = 2;
/** Height of the leader line between the magnifier callout and the sliver it points at (design px, scaled by unit). */
export const MAGNIFIER_LEADER = 14;

/** Room the magnifier callout takes above the bar: the chip height plus the leader, px. Shared by SegmentBar and the budgetBar layout. */
export const magnifierTopRoom = (calloutFontPx: number, padY: number, leaderPx: number = MAGNIFIER_LEADER): number =>
  calloutFontPx + 2 * padY + leaderPx;

const snap = (p: number): number => (Math.abs(p - 1) < 1e-4 ? 1 : p);

/** Seconds (absolute) at which the hero starts growing: after every other segment has started. */
export const heroStartTime = (start: number, count: number): number => start + Math.max(1, count) * SEGMENT_STAGGER;

/** Seconds (absolute) after which every segment, hero included, rests at exactly 1. */
export const segmentSettleTime = (start: number, count: number): number => heroStartTime(start, count) + HERO_SETTLE_SECONDS;

/**
 * Growth of one segment, 0..1 (the hero may pass 1 by at most HERO_MAX_OVERSHOOT, then settles on 1).
 * `index` is the segment's position in the bar (0-based), `count` the number of segments.
 * @example segmentProgress(t, 0.4, 0, 3, false) // first segment
 */
export const segmentProgress = (time: number, start: number, index: number, count: number, isHero: boolean): number => {
  if (isHero) {
    const raw = iosSpring(time - heroStartTime(start, count), SPRING_PRESETS.hero.response, {bounce: SPRING_PRESETS.hero.bounce});
    return snap(Math.min(1 + HERO_MAX_OVERSHOOT, Math.max(0, raw)));
  }
  return snap(Math.max(0, iosSpring(time - (start + Math.max(0, index) * SEGMENT_STAGGER), SEGMENT_RESPONSE)));
};

/** Pixel sizes for one bar. `mini` (inside a card) drops the legend and uses a slim bar. Numbers stay >= 36 px at 1080p. */
export const segmentBarSizing = (mini: boolean, u: number, barHeight?: number, legend?: boolean): {barHeight: number; showLegend: boolean; numberPx: number} => ({
  barHeight: barHeight ?? (mini ? 36 : 120) * u,
  showLegend: legend ?? !mini,
  numberPx: Math.max(36, 36 * u),
});

/** A negative figure always shows a minus sign, whatever the format (accounting parentheses already say it). */
export const withMinus = (text: string, value: number): string => (value < 0 && !/^[\s(]*[-\u2212\u2013]/.test(text) && !text.trimStart().startsWith('(') ? `\u2212${text}` : text);
