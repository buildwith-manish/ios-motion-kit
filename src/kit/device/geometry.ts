import {iosSpring} from '../motion/ios';

/** Pure geometry for the device module. All lengths are design px; multiply by unit(theme) when drawing. */
export const DEVICE_ASPECT = 390 / 844;
export const CARD_ASPECT = 1.586;

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const positive = (v: number, name: string): void => {
  if (!Number.isFinite(v) || v <= 0) throw new RangeError(`${name} must be a positive finite number`);
};

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DeviceGeometry {
  width: number;
  height: number;
  bezel: number;
  outerRadius: number;
  screenRadius: number;
  screen: Box;
  island: Box & {r: number};
}

/** iPhone-style bezel, screen and Dynamic Island for a device of the given height. */
export const deviceGeometry = (height: number): DeviceGeometry => {
  positive(height, 'height');
  const width = height * DEVICE_ASPECT;
  const bezel = height * 0.016;
  const outerRadius = width * 0.16;
  const screen = {x: bezel, y: bezel, w: width - 2 * bezel, h: height - 2 * bezel};
  const iw = screen.w * 0.3;
  const ih = iw * 0.3;
  return {
    width,
    height,
    bezel,
    outerRadius,
    screenRadius: Math.max(0, outerRadius - bezel),
    screen,
    island: {x: (width - iw) / 2, y: bezel + screen.h * 0.012, w: iw, h: ih, r: ih / 2},
  };
};

/** Largest device that fits an available box (any orientation). */
export const fitDevice = (availW: number, availH: number): DeviceGeometry => {
  positive(availW, 'availW');
  positive(availH, 'availH');
  return deviceGeometry(Math.min(availH, availW / DEVICE_ASPECT));
};

export interface LockScreenLayout {
  margin: number;
  dateY: number;
  dateSize: number;
  timeY: number;
  timeSize: number;
  bannerX: number;
  bannerW: number;
  bannerH: number;
  bannerGap: number;
  stackTop: number;
}

/** Lock screen text and notification stack positions inside a screen of screenW x screenH. */
export const lockScreenLayout = (screenW: number, screenH: number): LockScreenLayout => {
  positive(screenW, 'screenW');
  positive(screenH, 'screenH');
  const margin = screenW * 0.05;
  return {
    margin,
    dateY: screenH * 0.11,
    dateSize: screenW * 0.05,
    timeY: screenH * 0.145,
    timeSize: screenW * 0.22,
    bannerX: margin,
    bannerW: screenW - 2 * margin,
    bannerH: screenW * 0.2,
    bannerGap: screenW * 0.025,
    stackTop: screenH * 0.46,
  };
};

/** Top y of the notification at `index`. */
export const notificationSlotY = (layout: LockScreenLayout, index: number): number => layout.stackTop + index * (layout.bannerH + layout.bannerGap);

export interface NotificationMotion {
  progress: number;
  opacity: number;
  y: number;
  scale: number;
}

/** Spring slide-in of notification `index` (seconds). `rise` is the travel in px. */
export const notificationMotion = (time: number, start: number, index: number, stagger: number, response: number, rise: number, end?: number): NotificationMotion => {
  if (!Number.isFinite(time) || !Number.isFinite(start) || !Number.isFinite(stagger) || stagger < 0 || index < 0) throw new RangeError('Invalid notification timing');
  const p = clamp01(iosSpring(time - (start + index * stagger), response));
  const x = end === undefined ? 0 : clamp01(iosSpring(time - end, response));
  return {progress: p, opacity: p * (1 - x), y: (1 - p) * rise, scale: 0.96 + 0.04 * p};
};

export interface CardGeometry {
  width: number;
  height: number;
  radius: number;
  pad: number;
  chip: Box;
  numberY: number;
  numberSize: number;
  holderY: number;
  smallSize: number;
}

/** ISO credit-card proportions for a card of the given width. */
export const cardGeometry = (width: number): CardGeometry => {
  positive(width, 'width');
  const height = width / CARD_ASPECT;
  const pad = width * 0.07;
  const cw = width * 0.14;
  return {
    width,
    height,
    radius: width * 0.05,
    pad,
    chip: {x: pad, y: height * 0.3, w: cw, h: cw * 0.78},
    numberY: height * 0.6,
    numberSize: width * 0.065,
    holderY: height * 0.8,
    smallSize: width * 0.04,
  };
};

export interface SpecularSweep {
  /** Band centre as a fraction of card width (-0.4 .. 1.4). */
  x: number;
  opacity: number;
}

/** One-shot specular band across the card between start and start + duration (seconds). */
export const specularSweep = (time: number, start: number, duration: number): SpecularSweep => {
  if (!Number.isFinite(time) || !Number.isFinite(start)) throw new RangeError('Invalid sweep timing');
  positive(duration, 'duration');
  const p = clamp01((time - start) / duration);
  const eased = p * p * (3 - 2 * p);
  return {x: -0.4 + 1.8 * eased, opacity: p <= 0 || p >= 1 ? 0 : Math.sin(Math.PI * p)};
};

/** Groups card digits in fours; masks all but the last group when `mask` is true. */
export const formatCardNumber = (digits: string, mask = true): string => {
  const d = digits.replace(/\D/g, '').padEnd(16, '0').slice(0, 16);
  const groups = d.match(/.{4}/g) ?? [];
  return groups.map((g, i) => (mask && i < groups.length - 1 ? '••••' : g)).join(' ');
};

export interface DeviceSceneLayout {
  landscape: boolean;
  object: Box;
  text: Box;
}

/** Splits a scene box (px) into the object area and the text area: side by side when landscape, stacked when vertical. */
export const deviceSceneLayout = (w: number, h: number): DeviceSceneLayout => {
  positive(w, 'w');
  positive(h, 'h');
  if (w > h) return {landscape: true, object: {x: 0, y: 0, w: w * 0.42, h}, text: {x: w * 0.46, y: 0, w: w * 0.54, h}};
  return {landscape: false, object: {x: 0, y: 0, w, h: h * 0.64}, text: {x: 0, y: h * 0.68, w, h: h * 0.32}};
};
