import type {CSSProperties} from 'react';
import {unit} from './helpers';
import {moneyFeatures} from './features';
import type {ExtraWeightRole, Theme, TypeScaleEntry, TypeScaleExtraRole, TypeScaleRole, WeightRole} from './types';

/**
 * The type scale in design px (1080 short side; multiply by unit(theme) for the canvas). Floors follow
 * scripts/kit_layout_lint.config.json: text >= 28 (minText), label >= 36 (minLabel), hero 120..200 (hero.min/max).
 * The older Theme.type roles (display, title, body, caption, number) are unchanged.
 */
export const TYPE_SCALE: Readonly<Record<TypeScaleRole | TypeScaleExtraRole, TypeScaleEntry>> = {
  hero: {size: 160, min: 120, max: 200, lineHeight: 1, tracking: -0.03, family: 'display', weight: 'bold', tabular: true},
  /** Apple-ad numerals: Inter 400, tight display tracking, tabular. Same size range as hero. */
  heroLight: {size: 160, min: 120, max: 200, lineHeight: 1, tracking: -0.04, family: 'display', weight: 'light', tabular: true},
  number: {size: 96, min: 72, max: 120, lineHeight: 1, tracking: -0.02, family: 'display', weight: 'bold', tabular: true},
  figure: {size: 72, min: 48, max: 96, lineHeight: 1.05, tracking: -0.02, family: 'display', weight: 'bold', tabular: true},
  title: {size: 56, min: 40, max: 72, lineHeight: 1.1, tracking: -0.02, family: 'display', weight: 'bold', tabular: false},
  stat: {size: 48, min: 36, max: 64, lineHeight: 1.1, tracking: -0.01, family: 'display', weight: 'bold', tabular: true},
  label: {size: 36, min: 36, max: 44, lineHeight: 1.2, tracking: 0, family: 'body', weight: 'regular', tabular: false},
  caption: {size: 30, min: 28, max: 36, lineHeight: 1.25, tracking: 0.01, family: 'body', weight: 'regular', tabular: false},
  footnote: {size: 28, min: 28, max: 30, lineHeight: 1.25, tracking: 0.01, family: 'body', weight: 'regular', tabular: false},
};

/** The theme's type scale, or the kit default for themes built before typeScale existed. */
export const typeScaleOf = (theme: Theme): Readonly<Record<TypeScaleRole | TypeScaleExtraRole, TypeScaleEntry>> => (!theme.typeScale ? TYPE_SCALE : theme.typeScale.heroLight ? (theme.typeScale as Readonly<Record<TypeScaleRole | TypeScaleExtraRole, TypeScaleEntry>>) : {...TYPE_SCALE, ...theme.typeScale});

/** Weights used when a theme has no light / medium entry. */
export const EXTRA_WEIGHT_DEFAULTS: Readonly<Record<ExtraWeightRole, number>> = {light: 400, medium: 500};

/** Numeric weight of a weight role; light / medium fall back to 400 / 500 on themes that do not define them. */
export const weightOf = (theme: Theme, role: WeightRole | ExtraWeightRole): number => theme.weights[role] ?? EXTRA_WEIGHT_DEFAULTS[role as ExtraWeightRole];

/**
 * CSS for a scale role: family, size (design px * unit), weight, line height, tracking, tabular figures where the role has them.
 * @example <div style={scaleStyle(theme, 'hero')}>$2,480</div>
 */
export const scaleStyle = (theme: Theme, role: TypeScaleRole | TypeScaleExtraRole, opts: {scale?: number; color?: string; tabular?: boolean; weight?: WeightRole | ExtraWeightRole; autoTracking?: boolean; moneyCase?: boolean} = {}): CSSProperties => {
  const t = typeScaleOf(theme)[role];
  const {scale = 1, color = theme.colors.text.primary, tabular = t.tabular, weight = t.weight, autoTracking = false, moneyCase = false} = opts;
  const numeric = weightOf(theme, weight);
  const tracking = autoTracking && AUTO_TRACKING_ROLES.includes(role) ? trackingFor(t.size * scale, numeric) : t.tracking;
  return {
    fontFamily: theme.fonts[t.family], fontSize: t.size * scale * unit(theme), fontWeight: numeric, lineHeight: t.lineHeight,
    letterSpacing: `${tracking}em`, color, margin: 0,
    ...(tabular ? {fontVariantNumeric: 'tabular-nums', fontFeatureSettings: moneyCase ? moneyFeatures() : '"tnum" 1'} : null),
  };
};

/** Tracking (em) by design size (px at 1080 short side): tighter as the size grows, clamped to the first/last row. The one table. */
export const TRACKING_TABLE: ReadonlyArray<readonly [sizePx: number, em: number]> = [[32, -0.01], [64, -0.02], [96, -0.03], [128, -0.037], [160, -0.042], [200, -0.045]];
/** Extra tightening (em) for light weights, which look looser at display size; keyed by max weight. */
export const TRACKING_WEIGHT_DELTA: ReadonlyArray<readonly [maxWeight: number, em: number]> = [[400, -0.004], [500, -0.002]];
/** Roles that scaleStyle tracks by size when autoTracking is on. */
export const AUTO_TRACKING_ROLES: ReadonlyArray<TypeScaleRole | TypeScaleExtraRole> = ['hero', 'number', 'figure'];

/**
 * Pure: letter-spacing in em for a size in design px and a numeric weight. Linear between TRACKING_TABLE rows,
 * clamped outside (about -0.01 at 32 px down to -0.045 at 200 px), monotonic in size, plus a small light-weight delta.
 * @example trackingFor(160, 400) // about -0.046
 */
export const trackingFor = (sizePx: number, weight: number = 700): number => {
  const T = TRACKING_TABLE;
  let em = T[T.length - 1][1];
  if (!(sizePx > T[0][0])) em = T[0][1];
  else for (let i = 1; i < T.length; i++) {
    if (sizePx <= T[i][0]) { const [x0, y0] = T[i - 1]; const [x1, y1] = T[i]; em = y0 + ((y1 - y0) * (sizePx - x0)) / (x1 - x0); break; }
  }
  const d = TRACKING_WEIGHT_DELTA.find(([w]) => weight <= w);
  return Math.round((em + (d ? d[1] : 0)) * 10000) / 10000;
};
