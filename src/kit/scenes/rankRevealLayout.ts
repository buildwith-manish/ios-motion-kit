/** Pure layout of the ranked countdown: every size in canvas px, from the font width tables (never the DOM). 16:9 and 9:16. */
import {fitText} from '../text/layout';
import {formatNumber} from '../text/format';
import {measureText, metricsForTheme} from '../text/metrics';
import {numberSize} from '../text/numberSize';
import {safeRect, space, unit} from '../tokens';
import type {Theme} from '../tokens';
import {stateRow} from './regionData';
import {RANK_PUSH_TO, type RankReveal} from './rankReveal';
import type {RankCountdownItem} from './types';

/** Design px kept free in the header band for a CountdownRail (its default top-right corner): 560 long plus its end circles, 64 high. */
export const RAIL_RESERVE_W = 600;
export const RAIL_RESERVE_H = 64;
/** Row type never goes below this (design px): the kit's text floor. */
export const RANK_MIN_TEXT = 28;
/** Size steps of the top three (rank 1, 2, 3, then every other rank): number chip, name and value type. */
export const RANK_SCALE = {chip: [0.94, 0.88, 0.84, 0.78], text: [1.12, 1.06, 1.04, 1]} as const;

export type RankShapeKind = 'state' | 'city' | 'icon' | 'none';

/** What the hero draws for an item: its region (a state locator, or a city pin chip) wins over its icon. */
export const rankShapeKind = (item: RankCountdownItem): RankShapeKind => {
  const r = item.region;
  if (r !== undefined) return typeof r === 'string' && stateRow(r) ? 'state' : 'city';
  return item.icon ? 'icon' : 'none';
};

/** The USPS code of a state region, or undefined. */
export const rankStateCode = (item: RankCountdownItem): string | undefined => (typeof item.region === 'string' ? stateRow(item.region)?.usps : undefined);

/** Text under a city pin: "Austin, TX" or "Austin". */
export const rankCityText = (item: RankCountdownItem): string | undefined => {
  const r = item.region;
  if (r === undefined) return undefined;
  if (typeof r === 'string') return undefined;
  const st = r.state ? stateRow(r.state)?.usps : undefined;
  return st ? `${r.city}, ${st}` : r.city;
};

export interface RankRevealLayout {
  /** Where the whole block sits (canvas px): the title-safe rect shrunk about its centre by RANK_PUSH_TO, so the camera push never moves any edge outside the safe area. */
  box: {left: number; top: number; width: number; height: number};
  portrait: boolean;
  gap: number;
  /** Header band: title (left in landscape, under the rail row in portrait) and the rail's reserved corner. */
  headerH: number;
  railW: number;
  railH: number;
  titleW: number;
  titleFont: number;
  titleH: number;
  mainH: number;
  /** The current item, large. */
  heroW: number;
  heroH: number;
  heroPad: number;
  rankFont: number;
  nameFont: number;
  nameLines: number;
  valueFont: number;
  hasShape: boolean;
  shapeW: number;
  shapeH: number;
  /** The running list. */
  listW: number;
  listH: number;
  listPad: number;
  /** Top of the first slot inside the list card. */
  listOffset: number;
  rowH: number;
  rowGap: number;
  pitch: number;
  rowFont: number;
  rowChipW: number;
  /** Left and right padding of a row (the same on both sides, so amounts sit as far from the edge as the rank circle does). */
  rowPad: number;
  rowValueW: number;
  rowNameW: number;
  rowIcon: number;
  colGap: number;
  /** Header + main, never more than `safeH`. */
  totalH: number;
  safeH: number;
}

type LayoutScene = {title: string};

export const rankRevealLayout = (theme: Theme, scene: LayoutScene, rv: RankReveal): RankRevealLayout => {
  const u = unit(theme);
  const full = safeRect(theme, 'title');
  // The camera push (scale up to RANK_PUSH_TO about the block's centre) must keep every edge inside the safe area: lay out in the rect that scales to exactly the safe rect.
  const safe = {width: full.width / RANK_PUSH_TO, height: full.height / RANK_PUSH_TO};
  const box = {left: full.left + (full.width - safe.width) / 2, top: full.top + (full.height - safe.height) / 2, width: safe.width, height: safe.height};
  const portrait = theme.canvas.height > theme.canvas.width;
  const gap = space(theme, 6);
  const colGap = space(theme, 3);
  const bold = metricsForTheme(theme, theme.weights.bold, 'body');
  const n = rv.count;
  const items = rv.ranked.map((r) => r.item);
  const minText = RANK_MIN_TEXT * u;

  // Header: the title shares the band with the rail's corner in landscape; in portrait the rail has its own row above.
  const railW = RAIL_RESERVE_W * u;
  const railH = RAIL_RESERVE_H * u;
  const titleW = portrait ? safe.width : safe.width - railW - gap;
  const titleFit = fitText(scene.title, {maxWidth: titleW, maxFontSize: theme.type.title.size * u * (portrait ? 0.85 : 1.1), minFontSize: 34 * u, maxLines: 2, metrics: metricsForTheme(theme, theme.weights.bold, 'display'), lineHeight: 1.06});
  const titleH = titleFit.layout.height;
  const headerH = portrait ? railH + space(theme, 3) + titleH : Math.max(titleH, railH);
  const mainH = safe.height - headerH - gap;

  // Running list: `n` slots are always reserved so the card never changes size while items arrive.
  const listPad = space(theme, portrait ? 4 : 5);
  const rowGap = space(theme, portrait ? 1 : 2);
  const heroMin = portrait ? Math.max(430 * u, mainH * 0.36) : 0;
  const listCap = portrait ? mainH - heroMin - gap : mainH;
  const rowFloor = portrait ? 46 * u : 56 * u;
  const rowFit = (listCap - 2 * listPad - (n - 1) * rowGap) / n;
  const rowH = Math.max(rowFloor, Math.min((portrait ? 96 : 132) * u, rowFit));
  const pitch = rowH + rowGap;
  const content = n * pitch - rowGap;
  const listH = portrait ? 2 * listPad + content : mainH;
  const listOffset = portrait ? listPad : (listH - content) / 2;
  const rowFont = Math.max(minText, Math.min((portrait ? 40 : 44) * u, rowH * 0.5));
  const rowChipW = rowH * RANK_SCALE.chip[0];
  const maxText = RANK_SCALE.text[0];
  const texts = rv.ranked.map((r) => formatNumber(r.item.value, rv.spec));
  const widest = texts.reduce((best, t) => (measureText(t, 1, bold, -0.02) > measureText(best, 1, bold, -0.02) ? t : best), texts[0] ?? '');
  const rowValueW = measureText(widest, rowFont * maxText, bold, -0.02) * 1.04 + space(theme, 2);
  const rowIcon = items.some((i) => i.icon) ? rowFont * 1.1 : 0;

  const heroW = portrait ? safe.width : Math.floor((safe.width - gap) * 0.5);
  const listW = portrait ? safe.width : safe.width - gap - heroW;
  const heroH = portrait ? mainH - gap - listH : mainH;
  // A row has the same padding left and right. The rank circle sits centred in a slot of the widest chip, so every tier lines up and the amount ends `rowPad` from the edge.
  const rowPad = space(theme, 4);
  const rowNameW = Math.max(0, listW - 2 * listPad - 2 * rowPad - rowChipW - rowValueW - (rowIcon ? rowIcon + colGap : 0) - 2 * colGap);

  // Hero: rank number and shape on top, name, value. Fractions of the inner height share the card.
  const heroPad = space(theme, portrait ? 6 : 8);
  const innerW = heroW - 2 * heroPad;
  const innerH = heroH - 2 * heroPad;
  const hasShape = items.some((i) => rankShapeKind(i) !== 'none');
  const shapeH = hasShape ? innerH * 0.36 : 0;
  const shapeW = hasShape ? Math.min(innerW * 0.44, shapeH * 1.375) : 0;
  const rankText = `#${Math.max(...rv.ranked.map((r) => r.rank))}`;
  const rankFont = numberSize(rankText, Math.max(1, innerW - shapeW - (hasShape ? gap : 0)), {min: 48 * u, max: Math.max(48 * u, innerH * 0.36), metrics: bold});
  const nameFit = fitText(items.reduce((best, i) => (measureText(i.name, 1, bold) > measureText(best, 1, bold) ? i.name : best), items[0]?.name ?? ''), {maxWidth: innerW, maxFontSize: (portrait ? 64 : 76) * u, minFontSize: 36 * u, maxLines: 2, maxHeight: innerH * 0.27, metrics: bold, lineHeight: 1.1});
  const valueFont = numberSize(widest, innerW, {min: 40 * u, max: Math.max(40 * u, Math.min(innerH * 0.24, (portrait ? 110 : 150) * u)), metrics: bold});

  return {
    box, portrait, gap, headerH, railW, railH, titleW, titleFont: titleFit.fontSize, titleH, mainH,
    heroW, heroH, heroPad, rankFont, nameFont: nameFit.fontSize, nameLines: nameFit.layout.lines.length, valueFont, hasShape, shapeW, shapeH,
    listW, listH, listPad, listOffset, rowH, rowGap, pitch, rowFont, rowChipW, rowPad, rowValueW, rowNameW, rowIcon, colGap,
    totalH: headerH + gap + mainH, safeH: safe.height,
  };
};
