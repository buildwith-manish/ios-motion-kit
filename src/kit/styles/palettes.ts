/** Token definitions for the iOS style packs. Raw hex lives only in this file (allowlisted in scripts/kit_token_lint.config.json). */
import type {Appearance, PackPalette} from './types';

/** iOS system colours, dark appearance. */
export const SYSTEM_DARK = {blue: '#0A84FF', green: '#30D158', orange: '#FF9F0A', indigo: '#5E5CE6', pink: '#FF375F', teal: '#40C8E0', red: '#FF453A', yellow: '#FFD60A', purple: '#BF5AF2', cyan: '#64D2FF', gray: '#8E8E93'} as const;
/** iOS system colours, light appearance. */
export const SYSTEM_LIGHT = {blue: '#007AFF', green: '#34C759', orange: '#FF9500', indigo: '#5856D6', pink: '#FF2D55', teal: '#30B0C7', red: '#FF3B30', yellow: '#FFCC00', purple: '#AF52DE', cyan: '#32ADE6', gray: '#8E8E93'} as const;

export const PALETTE_BASE: Record<Appearance, PackPalette> = {
  dark: {
    accent: SYSTEM_DARK.blue, gain: SYSTEM_DARK.green, loss: SYSTEM_DARK.red, warning: SYSTEM_DARK.yellow, neutral: SYSTEM_DARK.gray,
    surface: {deep: '#000000', base: '#1C1C1E', lift: '#2C2C2E'},
    text: {primary: '#FFFFFF', secondary: '#E5E5EA', tertiary: '#D1D1D6'},
    tint: {a: SYSTEM_DARK.cyan, b: SYSTEM_DARK.purple, c: SYSTEM_DARK.green, d: '#3A3A3C'},
  },
  light: {
    accent: SYSTEM_LIGHT.blue, gain: SYSTEM_LIGHT.green, loss: SYSTEM_LIGHT.red, warning: SYSTEM_LIGHT.orange, neutral: SYSTEM_LIGHT.gray,
    surface: {deep: '#E5E5EA', base: '#F2F2F7', lift: '#FFFFFF'},
    text: {primary: '#111114', secondary: '#333338', tertiary: '#464649'},
    tint: {a: SYSTEM_LIGHT.cyan, b: SYSTEM_LIGHT.purple, c: SYSTEM_LIGHT.green, d: SYSTEM_LIGHT.yellow},
  },
};

/** Accent tints: only the accent changes. */
export const TINTS = ['blue', 'green', 'orange', 'indigo', 'pink', 'teal'] as const;
export type TintName = (typeof TINTS)[number];

/** Glass recipe colours per appearance (see tokens/glassTiers buildGlassTiers). */
export const GLASS_RECIPE = {
  dark: {fill: '#FFFFFF', fillFromGain: 1, fillToGain: 1, underlay: '#000000', underlayAlpha: 0.34, tierUnderlayAlpha: {card: 0.38, pill: 0.44, chip: 0.33, sheet: 0.51}, highlight: '#FFFFFF', rimGain: 1, insetGain: 1, ink: '#000000', inkGain: 1, shimmer: '#FFFFFF', shimmerAlpha: 0.4},
  light: {fill: '#FFFFFF', fillFromGain: 3.8, fillToGain: 5.6, underlay: '#141C30', underlayAlpha: 0.05, highlight: '#FFFFFF', rimGain: 1.45, insetGain: 2.4, ink: '#1E2846', inkGain: 0.45, shimmer: '#FFFFFF', shimmerAlpha: 0.75},
} as const;

export const WHITE = '#FFFFFF';
