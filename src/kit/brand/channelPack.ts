import {createTheme} from '../tokens/createTheme';
import {backdropsOf, ensureContrast, parseColor, ratio, rgbToHex, type RGB} from '../tokens/contrast';
import {looks} from '../tokens/look';
import {light, midnight} from '../tokens/themes';
import type {Canvas, Theme} from '../tokens/types';
import {SFX_FAMILIES, SFX_VARIANTS, type SfxFamily} from '../audio/families';

/** Font families the repo actually ships (docs/fonts.md). Add a family here only together with a row in that table. */
export const KIT_FONTS = ['Inter'] as const;
export type KitFont = (typeof KIT_FONTS)[number];
export type LookName = keyof typeof looks;
export type LockupLayout = 'tile-left' | 'stacked' | 'tile-only';
export type ChannelMode = 'dark' | 'light';

export interface StingSpec {family: SfxFamily; /** 0..SFX_VARIANTS-1 */ variant: number; /** 0..1 */ gain: number}

/** One config that is a whole channel identity. Monogram lockup only: no logo files (docs/assets.md). */
export interface ChannelPack {
  id: string;
  name: string;
  /** 1-3 letters or digits drawn on the lockup tile. */
  monogram: string;
  /** `accent` is used on dark; `accentLight` (optional) on light. Hex #RRGGBB. Text-safe variants are derived. */
  palette: {accent: string; accentLight?: string};
  look: LookName;
  fonts: {display: KitFont; body: KitFont};
  stings: {intro: StingSpec; outro: StingSpec};
  lockup: {layout: LockupLayout; tagline?: string};
}

const HEX = /^#[0-9A-Fa-f]{6}$/;
const rgbOf = (hex: string): RGB => parseColor(hex).rgb;
const accentFor = (pack: ChannelPack, mode: ChannelMode) => (mode === 'light' ? pack.palette.accentLight ?? pack.palette.accent : pack.palette.accent);

/** Theme for one mode: base theme + pack accent, derived accentText/onAccent, look preset and fonts. Pure. */
export const channelTheme = (pack: ChannelPack, mode: ChannelMode = 'dark', canvas?: Canvas): Theme => {
  const accent = accentFor(pack, mode);
  const base = mode === 'light' ? light : midnight;
  const draft = createTheme({name: `${pack.id}-${mode}`, colors: {accent}, ...(canvas ? {canvas} : {})}, base);
  let text = rgbOf(accent);
  for (const b of backdropsOf(draft)) text = ensureContrast(text, b.rgb, 4.6);
  const black: RGB = [0, 0, 0], white: RGB = [255, 255, 255];
  const a = rgbOf(accent);
  const onAccent = ratio(black, a) >= ratio(white, a) ? black : white;
  return createTheme({colors: {accentText: rgbToHex(text), onAccent: rgbToHex(onAccent)}, look: looks[pack.look], fonts: channelFonts(pack)}, draft);
};

/** All problems with a pack, [] when valid. Checks shape, font/sting/look names and contrast on light and dark. */
export const validateChannelPack = (pack: ChannelPack): string[] => {
  const e: string[] = [];
  if (!/^[a-z0-9-]{2,32}$/.test(pack.id ?? '')) e.push('id must be 2-32 chars of a-z 0-9 -');
  if (!pack.name || pack.name.length > 40) e.push('name must be 1-40 chars');
  if (!/^[A-Za-z0-9]{1,3}$/.test(pack.monogram ?? '')) e.push('monogram must be 1-3 letters or digits');
  if (!HEX.test(pack.palette?.accent ?? '')) e.push('palette.accent must be #RRGGBB');
  if (pack.palette?.accentLight !== undefined && !HEX.test(pack.palette.accentLight)) e.push('palette.accentLight must be #RRGGBB');
  if (!(pack.look in looks)) e.push(`look "${pack.look}" is not a preset (${Object.keys(looks).join(', ')})`);
  for (const r of ['display', 'body'] as const) if (!(KIT_FONTS as readonly string[]).includes(pack.fonts?.[r])) e.push(`fonts.${r} "${pack.fonts?.[r]}" is not in docs/fonts.md (${KIT_FONTS.join(', ')})`);
  for (const k of ['intro', 'outro'] as const) {
    const s = pack.stings?.[k];
    if (!s || !(SFX_FAMILIES as readonly string[]).includes(s.family)) e.push(`stings.${k}.family must be one of the SFX families`);
    else {
      if (!Number.isInteger(s.variant) || s.variant < 0 || s.variant >= SFX_VARIANTS) e.push(`stings.${k}.variant must be an integer 0..${SFX_VARIANTS - 1}`);
      if (!(s.gain >= 0 && s.gain <= 1)) e.push(`stings.${k}.gain must be 0..1`);
    }
  }
  if (!['tile-left', 'stacked', 'tile-only'].includes(pack.lockup?.layout)) e.push('lockup.layout must be tile-left | stacked | tile-only');
  if ((pack.lockup?.tagline?.length ?? 0) > 32) e.push('lockup.tagline max 32 chars');
  if (e.length) return e;
  for (const mode of ['dark', 'light'] as const) {
    const th = channelTheme(pack, mode);
    const c = th.colors;
    if (ratio(rgbOf(c.accent), rgbOf(c.background.base)) < 3) e.push(`${mode}: accent ${c.accent} is under 3:1 on the page (set palette.accentLight for light)`);
    if (ratio(rgbOf(c.onAccent), rgbOf(c.accent)) < 4.5) e.push(`${mode}: monogram letters on accent are under 4.5:1`);
    const worst = Math.min(...backdropsOf(th).map((b) => ratio(rgbOf(c.accentText), b.rgb)));
    if (worst < 4.5) e.push(`${mode}: accentText is ${worst.toFixed(2)}:1 on its worst backdrop (needs 4.5)`);
  }
  return e;
};

/** Throws one Error listing every problem. Returns the pack for chaining. */
export const assertChannelPack = (pack: ChannelPack): ChannelPack => {
  const e = validateChannelPack(pack);
  if (e.length) throw new Error(`channelPack "${pack?.id}": ${e.join('; ')}`);
  return pack;
};

/** Font stack for a role (the kit stack of a family listed in docs/fonts.md). */
export const channelFonts = (pack: ChannelPack): Theme['fonts'] => ({
  display: midnight.fonts.display.replace('"Inter"', `"${pack.fonts.display}"`),
  body: midnight.fonts.body.replace('"Inter"', `"${pack.fonts.body}"`),
});

/** The cue a video plays for the intro or outro sting. */
export const stingCue = (pack: ChannelPack, which: 'intro' | 'outro'): StingSpec => ({...pack.stings[which]});

export const SAMPLE_PACK: ChannelPack = {
  id: 'pay-ranked',
  name: 'Pay Ranked',
  monogram: 'PR',
  palette: {accent: '#3DF0A8', accentLight: '#00734A'},
  look: 'payRanked',
  fonts: {display: 'Inter', body: 'Inter'},
  stings: {intro: {family: 'brand-chime', variant: 0, gain: 0.8}, outro: {family: 'chime-success', variant: 0, gain: 0.7}},
  lockup: {layout: 'tile-left', tagline: 'Ranked by the data'},
};
