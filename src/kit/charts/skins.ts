/** Chart skins (pure): how marks are drawn. Geometry and animation never change; only fill, edge and weight do. */

export const CHART_SKINS = ['glass', 'flat', 'outline', 'gradient', 'minimal'] as const;
export type ChartSkin = (typeof CHART_SKINS)[number];

export const isChartSkin = (v: unknown): v is ChartSkin => typeof v === 'string' && (CHART_SKINS as readonly string[]).includes(v);

/** `file: path: message` error for a bad skin name; undefined when valid or unset. */
export const validateChartSkin = (file: string, path: string, v: unknown): string | undefined =>
  v === undefined || isChartSkin(v) ? undefined : `${file}: ${path}: unknown skin ${JSON.stringify(v)} (valid: ${CHART_SKINS.join(', ')})`;

export type FillMode = 'solid' | 'gradient' | 'tint' | 'none';

export interface SkinSpec {
  /** How a bar / sector / waterfall body is filled. */
  fill: FillMode;
  /** Opacity of the fill (top of the gradient for 'gradient'). */
  fillOpacity: number;
  /** Hairline edge around bodies: 0 none, else opacity of the series colour. */
  edgeOpacity: number;
  /** Edge width in design px (scaled by the theme unit). */
  edgeWidth: number;
  /** Multiplier on the mark's cap radius. */
  radiusScale: number;
  /** Multiplier on line stroke width. */
  lineScale: number;
  /** Fraction of the bar thickness drawn (1 = full band slot). */
  thickness: number;
  /** Area under a line: 'gradient' fade, uniform 'solid' tint, or 'none'. */
  area: FillMode;
  areaOpacity: number;
  /** Light inner top edge on bodies (frosted-glass hint, no blur or backdrop: real glass only via <Glass>). */
  sheen: boolean;
}

const SPECS: Readonly<Record<ChartSkin, SkinSpec>> = {
  glass: {fill: 'tint', fillOpacity: 0.62, edgeOpacity: 0.9, edgeWidth: 1, radiusScale: 1, lineScale: 1, thickness: 1, area: 'gradient', areaOpacity: 0.3, sheen: true},
  flat: {fill: 'solid', fillOpacity: 1, edgeOpacity: 0, edgeWidth: 0, radiusScale: 0.5, lineScale: 1, thickness: 1, area: 'solid', areaOpacity: 0.18, sheen: false},
  outline: {fill: 'tint', fillOpacity: 0.12, edgeOpacity: 1, edgeWidth: 2, radiusScale: 1, lineScale: 0.8, thickness: 1, area: 'none', areaOpacity: 0, sheen: false},
  gradient: {fill: 'gradient', fillOpacity: 1, edgeOpacity: 0, edgeWidth: 0, radiusScale: 1, lineScale: 1, thickness: 1, area: 'gradient', areaOpacity: 0.45, sheen: false},
  minimal: {fill: 'solid', fillOpacity: 0.9, edgeOpacity: 0, edgeWidth: 0, radiusScale: 4, lineScale: 0.6, thickness: 0.22, area: 'none', areaOpacity: 0, sheen: false},
};

/** Numbers behind a skin. */
export const skinSpec = (skin: ChartSkin): SkinSpec => SPECS[skin];

/** Bar thickness actually drawn: centred inside the slot; 1 keeps the existing geometry. Never below `minPx`. */
export const skinThickness = (slotPx: number, skin: ChartSkin | undefined, minPx: number): number => {
  if (!skin) return slotPx;
  return Math.min(slotPx, Math.max(minPx, slotPx * SPECS[skin].thickness));
};

/** Print-safe hatch patterns, assigned by series index so series differ without colour. */
export const PATTERNS = ['none', 'diagonal', 'dots', 'cross', 'horizontal', 'vertical'] as const;
export type PatternName = (typeof PATTERNS)[number];
export const patternFor = (index: number): PatternName => PATTERNS[((index % PATTERNS.length) + PATTERNS.length) % PATTERNS.length];

/** Pattern of a gain / loss mark: gains solid, losses hatched, so a greyscale print still separates them. */
export const deltaPattern = (kind: 'gain' | 'loss' | 'flat'): PatternName => (kind === 'loss' ? 'diagonal' : 'none');

/** Direction word for labels and alt text, so gain / loss never rely on colour. */
export const deltaMarkText = (delta: number): string => (delta > 0 ? '▲ ' : delta < 0 ? '▼ ' : '– ');
