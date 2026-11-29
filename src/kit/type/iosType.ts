import type {CSSProperties} from 'react';
import {unit} from '../tokens/helpers';
import {trackingFor, weightOf} from '../tokens/typeScale';
import type {ExtraWeightRole, Theme, WeightRole} from '../tokens/types';
import {measureText, metricsForFace} from '../text/metrics';
import type {FontMetrics} from '../text/metrics';
import type {IosTextStyleName, TypeSystemName} from './names';

export type TypeFace = 'display' | 'text';

/** One entry of the iOS text-style scale. `size` is design px at the 1080 short side (scaled for video; multiply by unit(theme)). */
export interface IosTextStyle {
  /** The iOS point size this style stands for. Inter Display is used from DISPLAY_MIN_PT, Inter text below. */
  pt: number;
  size: number;
  lineHeight: number;
  /** Weight role: headlines semibold (`regular` = 600), body 400 (`light`), caption 500 (`medium`). Never above 700. */
  weight: WeightRole | ExtraWeightRole;
  face: TypeFace;
}

/** Inter Display is drawn for 20 pt and above (rule: Display at 20 px and above, text face below). */
export const DISPLAY_MIN_PT = 20;
export const faceForPt = (pt: number): TypeFace => (pt >= DISPLAY_MIN_PT ? 'display' : 'text');

const def = (pt: number, size: number, lineHeight: number, weight: IosTextStyle['weight']): IosTextStyle => ({pt, size, lineHeight, weight, face: faceForPt(pt)});

/**
 * The iOS text styles scaled for video. Sizes keep every style at or above the 28 px text floor; headline-class styles are
 * semibold, body styles 400. Line heights follow the iOS ratios.
 * @example iosTextStyle(theme, 'largeTitle')
 */
export const IOS_TEXT_STYLES: Readonly<Record<IosTextStyleName, IosTextStyle>> = {
  largeTitle: def(34, 88, 1.2, 'regular'),
  title1: def(28, 72, 1.21, 'regular'),
  title2: def(22, 60, 1.27, 'regular'),
  title3: def(20, 52, 1.25, 'regular'),
  headline: def(17, 44, 1.29, 'regular'),
  body: def(17, 40, 1.29, 'light'),
  callout: def(16, 38, 1.31, 'light'),
  subhead: def(15, 36, 1.33, 'light'),
  footnote: def(13, 32, 1.38, 'light'),
  caption: def(12, 30, 1.33, 'medium'),
};

/** Tracking (em) of the text face by design size: a little open when small, 0 from 40 px. One table. */
export const TEXT_TRACKING_TABLE: ReadonlyArray<readonly [sizePx: number, em: number]> = [[30, 0.012], [32, 0.01], [36, 0.005], [40, 0]];

const lerpTable = (t: ReadonlyArray<readonly [number, number]>, x: number): number => {
  if (x <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) if (x <= t[i][0]) { const [x0, y0] = t[i - 1]; const [x1, y1] = t[i]; return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0); }
  return t[t.length - 1][1];
};

/**
 * Optical-size tracking in em: the display face follows trackingFor (about -0.02 at 52 px down to -0.045 at 200 px), the text
 * face opens slightly below 40 px. Non-increasing as the size grows, so larger text is always tighter.
 * @example iosTracking(88, 'display', 600) // about -0.0278
 */
export const iosTracking = (sizePx: number, face: TypeFace, weight: number = 600): number =>
  face === 'display' ? trackingFor(sizePx, weight) : Math.round(lerpTable(TEXT_TRACKING_TABLE, sizePx) * 10000) / 10000;

const colorOf = (theme: Theme, c: string): string => (c === 'primary' ? theme.colors.text.primary : c === 'secondary' ? theme.colors.text.secondary : c === 'tertiary' ? theme.colors.text.tertiary : c === 'accent' ? theme.colors.accentText : c);

/** Font stack for a face: Inter Display first for 'display', the theme's body stack for 'text'. Bundled files only; the rest are fallbacks. */
export const iosFamily = (theme: Theme, face: TypeFace): string => (face === 'text' ? theme.fonts.body : theme.fonts.display.startsWith('"Inter Display"') ? theme.fonts.display : `"Inter Display", ${theme.fonts.display}`);

export interface IosTextOptions {
  scale?: number;
  color?: 'primary' | 'secondary' | 'tertiary' | 'accent' | (string & {});
  weight?: WeightRole | ExtraWeightRole;
  tabular?: boolean;
}

/**
 * CSS of an iOS text style: face by size, tracking by size, weight by style. Opt-in: nothing else in the kit calls it.
 * @example <div style={iosTextStyle(theme, 'title2', {color: 'secondary'})}>Spending this week</div>
 */
export const iosTextStyle = (theme: Theme, name: IosTextStyleName, opts: IosTextOptions = {}): CSSProperties => {
  const s = IOS_TEXT_STYLES[name];
  const {scale = 1, color = 'primary', weight = s.weight, tabular = false} = opts;
  const w = weightOf(theme, weight);
  return {
    fontFamily: iosFamily(theme, s.face), fontSize: s.size * scale * unit(theme), fontWeight: w, lineHeight: s.lineHeight,
    letterSpacing: `${iosTracking(s.size * scale, s.face, w)}em`, color: colorOf(theme, color), margin: 0,
    ...(tabular ? {fontVariantNumeric: 'tabular-nums', fontFeatureSettings: '"tnum" 1'} : null),
  };
};

/** Width table that matches an iOS style's face and weight, for exact fitting. */
export const iosStyleMetrics = (theme: Theme, name: IosTextStyleName, weight?: WeightRole | ExtraWeightRole): FontMetrics =>
  metricsForFace(IOS_TEXT_STYLES[name].face, weightOf(theme, weight ?? IOS_TEXT_STYLES[name].weight));

/**
 * Opt-in type system for a theme: `'ios'` puts Inter Display first in the display stack (hero, number, figure, title, stat),
 * and width tables follow through metricsForTheme. Undefined returns the same theme object, so default output is unchanged.
 * @example const t = applyTypeSystem(packTheme(project.look, canvas), project.typeSystem);
 */
export const applyTypeSystem = (theme: Theme, system?: TypeSystemName): Theme =>
  system === 'ios' ? {...theme, typeSystem: 'ios', fonts: {...theme.fonts, display: iosFamily(theme, 'display')}} : theme;

export interface FaceChoice {
  face: TypeFace;
  /** Width in em of the string in each face (no tracking). */
  displayEm: number;
  textEm: number;
}

/**
 * Which face fits a string better at hero / headline size: Display when it is not wider than the text face (it nearly always
 * is narrower), otherwise Inter text. Pure, from the width tables.
 * @example bestFace('$1,248,900', 700).face // 'display'
 */
export const bestFace = (text: string, weight: number): FaceChoice => {
  const displayEm = measureText(text, 1, metricsForFace('display', weight));
  const textEm = measureText(text, 1, metricsForFace('text', weight));
  return {face: displayEm <= textEm + 1e-9 ? 'display' : 'text', displayEm, textEm};
};

