import React from 'react';
import type {CSSProperties} from 'react';
import {Glass} from '../glass';
import {over, parseColor, ratio, requiredRatio, ensureContrast, rgbToHex} from '../tokens/contrast';
import {radius, scaleStyle, space, unit} from '../tokens';
import {useTheme} from '../tokens/ThemeProvider';
import type {Theme} from '../tokens';
import {toneColor} from '../dataviz/common';
import type {Tone} from '../dataviz/common';

/**
 * Fill tones a monogram tile can take: accent + the three semantic hues (never `primary`/`secondary`, which are
 * text colours, not fills). Order is fixed so the same id always lands on the same tone.
 */
export const BRAND_TONES: readonly Tone[] = ['accent', 'positive', 'warning', 'negative'];

/**
 * Stable 32-bit FNV-1a hash of a string id. Pure, deterministic, same id -> same number every run.
 * @example hashId('san-francisco') // some fixed uint32
 */
export const hashId = (id: string): number => {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

/** Picks an index in [0, length) from a stable hash of `id`. @example paletteIndex('NY', 4) */
export const paletteIndex = (id: string, length: number): number => hashId(id) % length;

/** The fill tone a tile's monogram/id resolves to; same id -> same tone in every render. */
export const tileTone = (id: string): Tone => BRAND_TONES[paletteIndex(id, BRAND_TONES.length)];

/**
 * Foreground theme token (never a hard-coded colour) for text drawn on a tile filled with `tone`: whichever of
 * `onAccent` / text.primary has the higher contrast ratio against that fill, nudged by `ensureContrast` in the rare
 * case neither clears `requiredRatio` for the given text size/weight. Pure given the theme and tone.
 * @example tileForeground(theme, 'accent', 36, true) // theme.colors.onAccent, typically
 */
export const tileForeground = (theme: Theme, tone: Tone, sizePx: number = 36, bold: boolean = true): string => {
  const bg = parseColor(toneColor(theme, tone));
  const bgRGB = bg.a < 1 ? over(bg.rgb, bg.a, [0, 0, 0]) : bg.rgb;
  const candidates: Array<[string, string]> = [['onAccent', theme.colors.onAccent], ['primary', theme.colors.text.primary]];
  let best = candidates[0];
  let bestRatio = -1;
  for (const c of candidates) {
    const fg = parseColor(c[1]);
    const fgRGB = fg.a < 1 ? over(fg.rgb, fg.a, bgRGB) : fg.rgb;
    const r = ratio(fgRGB, bgRGB);
    if (r > bestRatio) { bestRatio = r; best = c; }
  }
  const required = requiredRatio(sizePx, bold);
  if (bestRatio >= required) return best[1];
  const fg = parseColor(best[1]);
  const fgRGB = fg.a < 1 ? over(fg.rgb, fg.a, bgRGB) : fg.rgb;
  return rgbToHex(ensureContrast(fgRGB, bgRGB, required));
};

export type TileSize = 'sm' | 'md' | 'lg';

/** Tile side length in design px (1080 short side), before `* unit(theme)`. */
export const TILE_SIZE_PX: Record<TileSize, number> = {sm: 64, md: 88, lg: 120};
/** Scale applied to the 36 px `label` role so letters grow with the tile but never drop below the 36 px floor. */
const LETTER_SCALE: Record<TileSize, number> = {sm: 1, md: 1.25, lg: 1.6};

export interface MonogramTileProps {
  /** Any stable identifier (a city slug, state code, company id, ...): picks the fill tone and, with no `label`, the letters. */
  id: string;
  /** 1-3 letters to draw. Defaults to `id` (first 3 chars, upper-cased). */
  label?: string;
  size?: TileSize;
  /** 1-based rank shown as a small corner badge. Omit for none. */
  rank?: number;
  theme?: Theme;
  style?: CSSProperties;
  className?: string;
}

/**
 * Glass tile with 1-3 letters, fill tone picked by a stable hash of `id` from the theme's accent/semantic palette,
 * and an optional corner rank badge. Foreground is chosen by contrast every render, never hard-coded.
 * @example <MonogramTile id="San Francisco" label="SF" size="md" rank={1} />
 */
export const MonogramTile: React.FC<MonogramTileProps> = ({id, label, size = 'md', rank, theme, style, className}) => {
  const ctx = useTheme();
  const th = theme ?? ctx;
  const u = unit(th);
  const sidePx = TILE_SIZE_PX[size];
  const side = sidePx * u;
  const letters = (label ?? id).slice(0, 3).toUpperCase();
  const tone = tileTone(id);
  const fill = toneColor(th, tone);
  const letterSize = 36 * LETTER_SCALE[size];
  const fg = tileForeground(th, tone, letterSize, true);
  const badgeDiameter = sidePx * 0.42 * u;

  return (
    <div data-kit-role="monogram-tile" className={className} style={{position: 'relative', width: side, height: side, flex: 'none', ...style}}>
      <Glass tier="chip" theme={th} width={side} height={side} radius="md" style={{background: `linear-gradient(135deg, ${fill}, ${fill})`}}>
        <div data-kit-role="monogram-letters" style={{...scaleStyle(th, 'label', {scale: LETTER_SCALE[size], color: fg}), position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center'}}>
          {letters}
        </div>
      </Glass>
      {rank !== undefined && (
        <div
          data-kit-role="rank-badge"
          style={{
            position: 'absolute', top: -badgeDiameter * 0.22, right: -badgeDiameter * 0.22,
            width: badgeDiameter, height: badgeDiameter, borderRadius: radius(th, 'pill'),
            background: th.colors.accent, boxShadow: `0 0 0 ${2 * u}px ${th.colors.background.deep}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          <span style={scaleStyle(th, 'footnote', {weight: 'bold', tabular: true, color: th.colors.onAccent})}>{rank}</span>
        </div>
      )}
    </div>
  );
};

export interface StateBadgeProps {
  /** Two-letter US state abbreviation, e.g. 'CA'. Also the hash id, so the same state always gets the same tone. */
  abbr: string;
  /** Optional value drawn below the tile (tabular figures), e.g. a count or dollar amount. */
  value?: string;
  size?: TileSize;
  rank?: number;
  theme?: Theme;
  style?: CSSProperties;
  className?: string;
}

/**
 * MonogramTile pinned to a 2-letter US state abbreviation, with an optional value line below it.
 * @example <StateBadge abbr="TX" value="482" rank={2} />
 */
export const StateBadge: React.FC<StateBadgeProps> = ({abbr, value, size = 'md', rank, theme, style, className}) => {
  const ctx = useTheme();
  const th = theme ?? ctx;
  return (
    <div data-kit-role="state-badge" className={className} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: space(th, 2), ...style}}>
      <MonogramTile id={abbr} label={abbr} size={size} rank={rank} theme={th} />
      {value !== undefined && (
        <span data-kit-role="state-value" style={scaleStyle(th, 'caption', {weight: 'bold', tabular: true, color: th.colors.text.secondary})}>{value}</span>
      )}
    </div>
  );
};
