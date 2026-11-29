import {buildGlassTiers} from '../tokens/glassTiers';
import {ensureContrast, lum, parseColor, rgbToHex, safeText, contrastTable, type RGB} from '../tokens/contrast';
import {light, midnight} from '../tokens/themes';
import type {Canvas, Theme, ThemeStyle} from '../tokens/types';
import {GLASS_RECIPE, WHITE} from './palettes';
import {motionFor} from './motion';
import {getStylePack, STYLE_PACK_NAMES} from './packs';
import {MOTION_PERSONALITIES, PACK_OVERRIDE_KEYS, type Appearance, type LookIssue, type PackLookSpec, type PackOverrides, type StylePack} from './types';

const rgb = (hex: string): RGB => parseColor(hex).rgb;
const toward = (c: RGB, end: RGB, t: number): RGB => c.map((v, i) => Math.round(v + (end[i] - v) * t)) as RGB;
const lumRatio = (a: RGB, b: RGB): number => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
export const HEX6 = /^#[0-9A-Fa-f]{6}$/;
/** Gain and loss must differ in lightness by at least this ratio, so the pair survives red/green colour blindness (the arrow or sign is still required). */
export const GAIN_LOSS_MIN_LUM_RATIO = 1.4;

/** Moves the pair apart in lightness (dark: gain toward white; light: loss toward black). Hue is kept. */
const separate = (gain: RGB, loss: RGB, appearance: Appearance): [RGB, RGB] => {
  let g = gain, l = loss;
  for (let i = 0; i < 40 && lumRatio(g, l) < GAIN_LOSS_MIN_LUM_RATIO; i++) {
    if (appearance === 'dark') g = toward(g, [255, 255, 255], 0.05);
    else if (lum(l) <= lum(g)) l = toward(l, [0, 0, 0], 0.06);
    else g = toward(g, [0, 0, 0], 0.06);
  }
  return [g, l];
};

const nameOf = (pack: StylePack, appearance: Appearance, o: PackOverrides): string => `${pack.name}${appearance === pack.appearance ? '' : `-${appearance}`}${o.accent ? `+${o.accent.slice(1).toLowerCase()}` : ''}${o.motion ? `+${o.motion}` : ''}`;

/** Theme for a pack. Colours are derived so every contrast row passes: accentText, gain, loss and warning are adjusted per backdrop (hue kept), onAccent picks the readable end. Pure. */
export const themeFromPack = (pack: StylePack, appearance: Appearance = pack.appearance, overrides: PackOverrides = {}, canvas?: Canvas): Theme => {
  const p = pack.palette[appearance];
  const base = appearance === 'dark' ? midnight : light;
  const accent = overrides.accent ?? p.accent;
  const baseRgb = rgb(p.surface.base);
  const accentFill = appearance === 'light' ? rgbToHex(ensureContrast(rgb(accent), rgb(WHITE), 4.5)) : accent;
  const onAccent = appearance === 'light' ? WHITE : rgbToHex(ensureContrast(lumRatio(rgb(p.surface.deep), rgb(accent)) >= lumRatio(rgb(WHITE), rgb(accent)) ? rgb(p.surface.deep) : rgb(WHITE), rgb(accent), 4.5));
  const motion = overrides.motion ?? pack.motion;
  const draft: Theme = {
    ...base,
    name: nameOf(pack, appearance, overrides),
    ...(canvas ? {canvas} : {}),
    colors: {
      background: {...p.surface}, text: {...p.text}, accent: accentFill, accentText: accent, orbMaxAlpha: 0.35, onAccent,
      semantic: {positive: p.gain, warning: p.warning, negative: p.loss}, tint: {...p.tint},
    },
    glass: buildGlassTiers(GLASS_RECIPE[appearance]),
    motion: motionFor(base.motion, motion),
  };
  const fixed = (role: 'accentText' | 'positive' | 'warning' | 'negative'): RGB => rgb(safeText(draft, role));
  const [gainText, lossText] = separate(fixed('positive'), fixed('negative'), appearance);
  const [gainFill, lossFill] = separate(ensureContrast(rgb(p.gain), baseRgb, 3), ensureContrast(rgb(p.loss), baseRgb, 3), appearance);
  const style: ThemeStyle = {
    pack: pack.name, appearance, gain: rgbToHex(gainText), loss: rgbToHex(lossText), gainFill: rgbToHex(gainFill), lossFill: rgbToHex(lossFill),
    neutral: p.neutral, glassTier: pack.glassTier, motion, density: pack.density,
  };
  return {
    ...draft,
    colors: {...draft.colors, accentText: rgbToHex(fixed('accentText')), semantic: {positive: style.gain, warning: rgbToHex(fixed('warning')), negative: style.loss}},
    style,
  };
};

/** Contrast failures of a theme as readable strings (empty = every row passes). */
export const contrastFailures = (theme: Theme): string[] => contrastTable(theme).filter((r) => !r.pass).map((r) => `${r.role} on ${r.surface}/${r.backdrop} is ${r.ratio}:1, needs ${r.required}:1`);

/** Checks the overrides of a pack look: allowlisted keys only, valid values, and the resulting theme passes contrast in both appearances. */
export const validateOverrides = (pack: StylePack, o: unknown, path: string): LookIssue[] => {
  const out: LookIssue[] = [];
  if (o === null || typeof o !== 'object' || Array.isArray(o)) return [{path, message: `overrides must be an object with only: ${PACK_OVERRIDE_KEYS.join(', ')}`}];
  const rec = o as Record<string, unknown>;
  for (const k of Object.keys(rec)) if (!(PACK_OVERRIDE_KEYS as readonly string[]).includes(k)) out.push({path: `${path}.${k}`, message: `\"${k}\" cannot be overridden (allowed: ${PACK_OVERRIDE_KEYS.join(', ')})`});
  if (rec.motion !== undefined && !(MOTION_PERSONALITIES as readonly unknown[]).includes(rec.motion)) out.push({path: `${path}.motion`, message: `motion must be one of ${MOTION_PERSONALITIES.join(', ')}`});
  if (rec.accent !== undefined) {
    if (typeof rec.accent !== 'string' || !HEX6.test(rec.accent)) out.push({path: `${path}.accent`, message: 'accent must be a 6-digit hex colour like "#FF6A00"'});  // lint-allow
    else for (const a of ['dark', 'light'] as const) {
      const fails = contrastFailures(themeFromPack(pack, a, {accent: rec.accent}));
      if (fails.length) out.push({path: `${path}.accent`, message: `accent ${rec.accent} breaks contrast in the ${a} appearance: ${fails[0]}${fails.length > 1 ? ` (+${fails.length - 1} more)` : ''}`});
    }
  }
  return out;
};

/** Validates `look` when it is a style pack name or `{extends, overrides}`. `legacy` = the old look names, which stay valid as plain strings. */
export const validateLook = (look: unknown, legacy: readonly string[], path = 'look'): LookIssue[] => {
  const valid = [...legacy, ...STYLE_PACK_NAMES].join(', ');
  if (typeof look === 'string') return legacy.includes(look) || getStylePack(look) ? [] : [{path, message: `look must be one of ${valid}, or {extends, overrides}`}];
  if (look === null || typeof look !== 'object' || Array.isArray(look)) return [{path, message: `look must be one of ${valid}, or {extends, overrides}`}];
  const o = look as Record<string, unknown>;
  const out: LookIssue[] = [];
  for (const k of Object.keys(o)) if (k !== 'extends' && k !== 'overrides') out.push({path: `${path}.${k}`, message: `unknown field \"${k}\" (allowed: extends, overrides)`});
  const pack = typeof o.extends === 'string' ? getStylePack(o.extends) : undefined;
  if (!pack) { out.push({path: `${path}.extends`, message: `extends must be a style pack: ${STYLE_PACK_NAMES.join(', ')}`}); return out; }
  if (o.overrides !== undefined) out.push(...validateOverrides(pack, o.overrides, `${path}.overrides`));
  return out;
};

export interface ResolvedPackLook {
  pack: StylePack;
  overrides: PackOverrides;
}
/** Resolves a pack look (name or `{extends, overrides}`); undefined for legacy names and invalid input. Pure. */
export const resolvePackLook = (look: unknown): ResolvedPackLook | undefined => {
  const spec = look as PackLookSpec;
  const pack = typeof spec === 'string' ? getStylePack(spec) : spec && typeof spec === 'object' && typeof spec.extends === 'string' ? getStylePack(spec.extends) : undefined;
  if (!pack) return undefined;
  return {pack, overrides: typeof spec === 'object' && spec.overrides ? {...spec.overrides} : {}};
};

/** Theme for a project `look` (pack name or `{extends, overrides}`), optionally with the project canvas. Undefined for legacy looks. */
export const packTheme = (look: unknown, canvas?: Canvas, appearance?: Appearance): Theme | undefined => {
  const r = resolvePackLook(look);
  return r ? themeFromPack(r.pack, appearance ?? r.pack.appearance, r.overrides, canvas) : undefined;
};
