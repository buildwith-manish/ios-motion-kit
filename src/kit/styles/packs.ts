import {PALETTE_BASE, SYSTEM_DARK, SYSTEM_LIGHT, TINTS, type TintName} from './palettes';
import type {Appearance, PackPalette, StylePack} from './types';

const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);
const withAccent = (p: Record<Appearance, PackPalette>, accent: Record<Appearance, string>): Record<Appearance, PackPalette> => ({dark: {...p.dark, accent: accent.dark}, light: {...p.light, accent: accent.light}});

const systemDark: StylePack = {name: 'systemDark', appearance: 'dark', palette: PALETTE_BASE, glassTier: 'card', motion: 'normal', density: 'balanced'};
const systemLight: StylePack = {...systemDark, name: 'systemLight', appearance: 'light'};

/** Money pack: green gain, red loss, neutral grays; the accent is the gain green. */
const money: StylePack = {
  name: 'money', appearance: 'dark', glassTier: 'card', motion: 'calm', density: 'dense',
  palette: withAccent(PALETTE_BASE, {dark: SYSTEM_DARK.green, light: SYSTEM_LIGHT.green}),
};

const tinted = (base: StylePack): StylePack[] => TINTS.map((t: TintName) => ({...base, name: `${base.name}${cap(t)}`, palette: withAccent(base.palette, {dark: SYSTEM_DARK[t], light: SYSTEM_LIGHT[t]})}));

/** Every style pack, by name. */
export const STYLE_PACKS: Readonly<Record<string, StylePack>> = Object.fromEntries([systemDark, ...tinted(systemDark), systemLight, ...tinted(systemLight), money].map((p) => [p.name, p]));
export const STYLE_PACK_NAMES: readonly string[] = Object.keys(STYLE_PACKS);
export const getStylePack = (name: string): StylePack | undefined => STYLE_PACKS[name];
