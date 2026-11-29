import type {Canvas} from '../tokens/types';
import type {LayoutFormat, LayoutGeometry, LayoutName, SlotPlacement} from './types';

/** Format of a canvas from its aspect ratio: wider than tall = long, taller than wide = shorts, equal = square. */
export const formatOfCanvas = (canvas: Pick<Canvas, 'width' | 'height'>): LayoutFormat => (canvas.width > canvas.height ? 'long' : canvas.height > canvas.width ? 'shorts' : 'square');

/** Share of the safe rect each band takes (fractions, sum <= 1 with the gaps taken out first). */
const COLUMN: Record<'hero' | 'stack' | 'split' | 'fullBleed', {title: number; hero: number; support: number}> = {
  hero: {title: 0.2, hero: 0.5, support: 0.3},
  stack: {title: 0.16, hero: 0.58, support: 0.26},
  split: {title: 0.18, hero: 0.52, support: 0.3},
  fullBleed: {title: 0.14, hero: 0.68, support: 0.18},
};
/** Footer strip height as a share of the safe rect height. */
const FOOTER_SHARE = 0.06;
/** Landscape split: hero takes this share of the row width, support the rest. */
const SPLIT_HERO_SHARE = 0.58;
/** Landscape sidebar: the side column takes this share of the width. */
const SIDEBAR_SHARE = 0.34;

const place = (x: number, y: number, width: number, height: number, align: SlotPlacement['align']): SlotPlacement => ({x, y, width, height, align});

/**
 * Pure slot geometry for one layout, in px relative to the title-safe rect of size width x height. Slots never overlap
 * (so layout lint's overlap rule passes) and stay inside the rect. `gap` is the spacing token in px.
 * `sidebar` needs a landscape canvas; ask {@link layoutSupport} first (a vertical request throws here).
 * @example layoutGeometry('split', 'long', 1600, 800, 24)
 */
export const layoutGeometry = (layout: Exclude<LayoutName, 'default'>, format: LayoutFormat, width: number, height: number, gap: number): LayoutGeometry => {
  if (![width, height, gap].every(Number.isFinite) || width <= 0 || height <= 0 || gap < 0) throw new RangeError('layoutGeometry needs a positive size and a non-negative gap');
  const footerH = height * FOOTER_SHARE;
  const body = height - footerH - gap;
  const footer = place(0, height - footerH, width, footerH, 'start');
  const base = {layout, format};
  if (layout === 'sidebar') {
    if (format !== 'long') throw new RangeError(`sidebar needs the long format, got ${format}`);
    const sideW = width * SIDEBAR_SHARE;
    const mainX = sideW + gap;
    const sideTitleH = body * 0.4;
    return {...base, bleed: false, title: place(0, 0, sideW, sideTitleH, 'start'), hero: place(mainX, 0, width - mainX, body, 'center'), support: place(0, sideTitleH + gap, sideW, body - sideTitleH - gap, 'start'), footer};
  }
  const k = COLUMN[layout];
  const align: SlotPlacement['align'] = layout === 'stack' ? 'start' : 'center';
  const free = body - gap * 2;
  const titleH = free * k.title;
  const heroH = free * k.hero;
  const supH = free * k.support;
  const title = place(0, 0, width, titleH, align);
  if (layout === 'split' && format === 'long') {
    const rowY = titleH + gap;
    const rowH = body - rowY;
    const heroW = (width - gap) * SPLIT_HERO_SHARE;
    return {...base, bleed: false, title, hero: place(0, rowY, heroW, rowH, 'center'), support: place(heroW + gap, rowY, width - heroW - gap, rowH, 'center'), footer};
  }
  const heroY = titleH + gap;
  return {...base, bleed: layout === 'fullBleed', title, hero: place(0, heroY, width, heroH, 'center'), support: place(0, heroY + heroH + gap, width, supH, align), footer};
};

/** True when the rect lies inside 0..width x 0..height (tolerance for float rounding). */
export const rectInside = (r: {x: number; y: number; width: number; height: number}, width: number, height: number, eps = 1e-6): boolean =>
  r.x >= -eps && r.y >= -eps && r.x + r.width <= width + eps && r.y + r.height <= height + eps;

/** True when two rects overlap by more than `eps` on both axes. */
export const rectsOverlap = (a: {x: number; y: number; width: number; height: number}, b: {x: number; y: number; width: number; height: number}, eps = 1e-6): boolean =>
  Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > eps && Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > eps;
