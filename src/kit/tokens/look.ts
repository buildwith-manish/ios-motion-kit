import type {DeepPartial, ElevationKey, ElevationSpec, ShadowSpec, Theme} from './types';
import {parseColor} from './contrast';

/** Colour grade shared by every scene (applied by <Finish>). `tintAmount` 0 = no tint. */
export interface LookGrade {tint: string; tintAmount: number; contrast: number; saturation: number; vignette: number}
/** One shared lighting + grade system. angleDeg: where the key light is on screen (0 = top, clockwise; 315 = top-left); elevationDeg: 90 = straight on / overhead. */
export interface Look {
  lightDir: {angleDeg: number; elevationDeg: number};
  shadow: {softness: Record<ElevationKey, number>};
  light: {key: number; rim: number; ambient: number};
  grade: LookGrade;
}
export type LookInput = DeepPartial<Look>;

export const DEFAULT_LOOK: Look = {
  lightDir: {angleDeg: 315, elevationDeg: 55},
  shadow: {softness: {e0: 1, e1: 1, e2: 1, e3: 1, e4: 1}},
  light: {key: 1, rim: 1, ambient: 1},
  grade: {tint: '#FFFFFF', tintAmount: 0, contrast: 1, saturation: 1, vignette: 1},
};

/** Presets. Only applied where a theme sets `look: looks.payRanked`; no built-in theme does. */
export const looks = {
  /** Dark, cool-neutral, soft key light from the top-left. */
  payRanked: {
    lightDir: {angleDeg: 315, elevationDeg: 55},
    shadow: {softness: {e0: 1, e1: 1.1, e2: 1.25, e3: 1.4, e4: 1.6}},
    light: {key: 0.9, rim: 0.7, ambient: 0.9},
    grade: {tint: '#B8C8E0', tintAmount: 0.6, contrast: 1.04, saturation: 0.94, vignette: 1.15},
  } as Look,
};

/** Resolved look: theme.look merged over DEFAULT_LOOK. Pure. */
export const lookOf = (theme: Theme): Look => {
  const l = theme.look ?? {};
  return {
    lightDir: {...DEFAULT_LOOK.lightDir, ...l.lightDir},
    shadow: {softness: {...DEFAULT_LOOK.shadow.softness, ...l.shadow?.softness}},
    light: {...DEFAULT_LOOK.light, ...l.light},
    grade: {...DEFAULT_LOOK.grade, ...l.grade},
  };
};

const rad = (d: number) => (d * Math.PI) / 180;
const r3 = (x: number) => Math.round(x * 1000) / 1000 + 0;

/** CSS gradient angle for surfaces lit by the key light (CSS 135deg = light from the top-left). */
export const glassAngleDeg = (look: Look): number => (look.lightDir.angleDeg + 180) % 360;

/** Shadow offset (x, y) for a layer whose straight-down offset is `y`: falls away from the light; lower elevation = longer sideways throw. */
export const shadowOffset = (lightDir: Look['lightDir'], y: number): {x: number; y: number} => {
  const a = rad(lightDir.angleDeg);
  const r = Math.min(1, Math.max(0, 1 / Math.tan(rad(Math.max(1, lightDir.elevationDeg))))) * 0.5;
  return {x: r3(-Math.sin(a) * y * r), y: r3(y * (1 + Math.cos(a) * r))};
};

/** One shadow layer re-aimed along the light direction and softened per elevation. */
export const aimShadow = (look: Look, s: ShadowSpec, key?: ElevationKey): ShadowSpec => {
  const o = shadowOffset(look.lightDir, s.y);
  return {...s, x: r3(s.x + o.x), y: o.y, blur: r3(s.blur * (key ? look.shadow.softness[key] : 1))};
};

/** Elevation spec for `key`; with no `theme.look` it returns theme.elevation[key] untouched (same reference). */
export const lookedElevation = (theme: Theme, key: ElevationKey): ElevationSpec | undefined => {
  const base = theme.elevation?.[key];
  if (!base || !theme.look) return base;
  const look = lookOf(theme);
  return {...base, shadows: base.shadows.map((s) => aimShadow(look, s, key))};
};

/** World position for the key or rim light at `radius`; screen-left/top = -x/+y, z toward the camera. */
export const lightPosition = (lightDir: Look['lightDir'], radius: number, kind: 'key' | 'rim'): [number, number, number] => {
  const a = rad(lightDir.angleDeg), e = rad(lightDir.elevationDeg);
  const k: [number, number, number] = [Math.sin(a) * Math.cos(e) * radius, Math.cos(a) * Math.cos(e) * radius, Math.sin(e) * radius];
  return kind === 'key' ? [r3(k[0]), r3(k[1]), r3(k[2])] : [r3(-k[0]), r3(k[1] * 0.4 + 0.5), r3(-Math.abs(k[2]) * 0.8)];
};

/** 4x5 feColorMatrix values (20 numbers) for the grade: saturation, then contrast about mid-grey, then tint gain. */
export const gradeMatrix = (g: LookGrade): number[] => {
  const [lr, lg, lb] = [0.2126, 0.7152, 0.0722];
  const s = g.saturation, c = g.contrast;
  const sat = [[lr * (1 - s) + s, lg * (1 - s), lb * (1 - s)], [lr * (1 - s), lg * (1 - s) + s, lb * (1 - s)], [lr * (1 - s), lg * (1 - s), lb * (1 - s) + s]];
  const t = parseColor(g.tint).rgb.map((v) => v / 255);
  const tl = Math.max(0.01, lr * t[0] + lg * t[1] + lb * t[2]);
  const out: number[] = [];
  for (let i = 0; i < 3; i++) {
    const gain = 1 + g.tintAmount * (t[i] / tl - 1);
    sat[i].forEach((v) => out.push(Math.round(v * c * gain * 10000) / 10000 + 0));
    out.push(0, Math.round(gain * 0.5 * (1 - c) * 10000) / 10000 + 0);
  }
  out.push(0, 0, 0, 1, 0);
  return out;
};

/** The grade applied to one 0..255 colour (same maths as the filter), clamped. */
export const applyGrade = (rgb: [number, number, number], g: LookGrade): [number, number, number] => {
  const m = gradeMatrix(g);
  const v = rgb.map((x) => x / 255);
  return [0, 1, 2].map((i) => Math.round(Math.min(1, Math.max(0, m[i * 5] * v[0] + m[i * 5 + 1] * v[1] + m[i * 5 + 2] * v[2] + m[i * 5 + 4])) * 255)) as [number, number, number];
};
