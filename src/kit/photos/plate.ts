import {iosEase, iosSpring} from '../motion';
import {safeRect} from '../tokens';
import type {Canvas, Theme} from '../tokens';
import type {ObjectOptions, PlateOptions, ScrimKind} from './types';

export const PLATE_DEFAULTS = {scrimStrength: 0.55, blur: 6, vignette: 0.4, push: 0.06, pushSeconds: 14} as const;
export const BLUR_MAX = 24;
/** Share of the free room the object may fill: the rest absorbs the float and the spring rise. */
const OBJECT_FIT = 0.9;
export const OBJECT_DEFAULTS = {size: 0.78, delay: 0.25, floatSeconds: 6, floatAmount: 0.012, enterResponse: 0.7} as const;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));

/** Blur in design units, clamped to 0-24. */
export const clampBlur = (blur: number | undefined): number => clamp(blur ?? PLATE_DEFAULTS.blur, 0, BLUR_MAX);

export interface PlateBox {left: number; top: number; width: number; height: number}

/**
 * Split of a canvas: the plate takes the first third (left third in landscape, top third in portrait), the content the other two thirds.
 * @example plateRegions({fps: 30, width: 1920, height: 1080}) // plate 640 wide, content 1280 wide at left 640
 */
export const plateRegions = (canvas: Canvas): {plate: PlateBox; content: PlateBox; axis: 'x' | 'y'} => {
  if (canvas.width >= canvas.height) {
    const w = Math.round(canvas.width / 3);
    return {axis: 'x', plate: {left: 0, top: 0, width: w, height: canvas.height}, content: {left: w, top: 0, width: canvas.width - w, height: canvas.height}};
  }
  const h = Math.round(canvas.height / 3);
  return {axis: 'y', plate: {left: 0, top: 0, width: canvas.width, height: h}, content: {left: 0, top: h, width: canvas.width, height: canvas.height - h}};
};

/** The theme a scene template lays itself out in when it only owns the content region (same tokens, smaller canvas). */
export const contentTheme = (theme: Theme): Theme => {
  const {content} = plateRegions(theme.canvas);
  return {...theme, canvas: {...theme.canvas, width: content.width, height: content.height}};
};

/** Slow push: scale and drift at `time` seconds since the scene start. Pure; eases out with the iOS curve, holds at the end. */
export const platePush = (time: number, opts: Pick<PlateOptions, 'push' | 'pushSeconds'> = {}): {scale: number; shift: number} => {
  const push = clamp(opts.push ?? PLATE_DEFAULTS.push, 0, 0.3);
  const secs = Math.max(0.1, opts.pushSeconds ?? PLATE_DEFAULTS.pushSeconds);
  const p = iosEase(clamp(time / secs, 0, 1));
  return {scale: 1 + push * p, shift: push * p};
};

const hexRgb = (hex: string): [number, number, number] | undefined => {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})/i.exec(hex.trim());
  if (!m) return undefined;
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
};
const luma = (hex: string): number => { const c = hexRgb(hex); return c ? (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255 : 0; };

/** Scrim base colour from theme tokens: background.deep for 'auto', else the darker / lighter of background.deep and text.primary. */
export const scrimColor = (theme: Theme, kind: ScrimKind = 'auto'): string => {
  const a = theme.colors.background.deep, b = theme.colors.text.primary;
  if (kind === 'auto') return a;
  const [dark, light] = luma(a) <= luma(b) ? [a, b] : [b, a];
  return kind === 'dark' ? dark : light;
};

/** Resolved plate options with defaults and clamps applied. */
export const resolvePlate = (o: PlateOptions): Required<PlateOptions> => ({
  name: o.name,
  scrim: o.scrim ?? 'auto',
  scrimStrength: clamp(o.scrimStrength ?? PLATE_DEFAULTS.scrimStrength, 0, 1),
  blur: clampBlur(o.blur),
  vignette: clamp(o.vignette ?? PLATE_DEFAULTS.vignette, 0, 1),
  push: clamp(o.push ?? PLATE_DEFAULTS.push, 0, 0.3),
  pushSeconds: Math.max(0.1, o.pushSeconds ?? PLATE_DEFAULTS.pushSeconds),
});

/** Object pose at `time` seconds since the scene start: spring entrance (rise, scale, fade) plus a slow float. All in share-of-height units. */
export const objectPose = (time: number, opts: Pick<ObjectOptions, 'float' | 'delay'> = {}): {opacity: number; scale: number; rise: number; float: number; settled: boolean} => {
  const t = time - (opts.delay ?? OBJECT_DEFAULTS.delay);
  const p = iosSpring(t, OBJECT_DEFAULTS.enterResponse, {bounce: 0.12});
  const floating = opts.float ?? true;
  return {
    opacity: clamp(t <= 0 ? 0 : iosSpring(t, 0.45), 0, 1),
    scale: 0.86 + 0.14 * p,
    rise: (1 - p) * 0.08,
    float: floating && t > 0 ? Math.sin((2 * Math.PI * t) / OBJECT_DEFAULTS.floatSeconds) * OBJECT_DEFAULTS.floatAmount * clamp(t / 1.5, 0, 1) : 0,
    settled: t > OBJECT_DEFAULTS.enterResponse * 2,
  };
};

/**
 * Square box of the object: `size` of the plate column's short side, but never outside the plate column intersected with the
 * title safe area (inset a little more so the float and spring rise stay inside), centred in what is left.
 */
export const objectBox = (theme: Theme, size: number = OBJECT_DEFAULTS.size): PlateBox => {
  const {plate} = plateRegions(theme.canvas);
  const safe = safeRect(theme, 'title');
  const left = Math.max(plate.left, safe.left), top = Math.max(plate.top, safe.top);
  const right = Math.min(plate.left + plate.width, safe.left + safe.width), bottom = Math.min(plate.top + plate.height, safe.top + safe.height);
  const room = Math.max(1, Math.min(right - left, bottom - top));
  const side = Math.round(Math.min(Math.min(plate.width, plate.height) * clamp(size, 0.1, 1.2), room * OBJECT_FIT));
  return {left: Math.round((left + right - side) / 2), top: Math.round((top + bottom - side) / 2), width: side, height: side};
};
