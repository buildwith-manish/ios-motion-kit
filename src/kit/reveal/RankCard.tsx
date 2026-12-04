import React from 'react';
import type {CSSProperties, ReactNode} from 'react';
import {Glass} from '../glass';
import {MonogramTile, type TileSize} from '../ui/BrandTiles';
import {radius, scaleStyle, space, textStyle, unit} from '../tokens';
import type {Theme} from '../tokens';

export interface RankCardMonogram {
  id: string;
  label?: string;
  size?: TileSize;
  /** Theme tint key used for the optional border around the MonogramTile. */
  borderTint?: keyof Theme['colors']['tint'];
}

export interface RankCardProps {
  theme: Theme;
  /** Rank badge slot, for example `#1` or a compact React node. */
  rank: ReactNode;
  /** MonogramTile slot; `borderTint` adds the optional theme-tint border. */
  monogram?: RankCardMonogram;
  title: ReactNode;
  /** Hero-number slot, for example `NumberText` or a formatted value. */
  heroNumber: ReactNode;
  /** Extra-content slot, such as a mini SegmentBar. */
  children?: ReactNode;
  kitRole?: 'hero' | 'secondary';
  style?: CSSProperties;
}

/** Slot card for one revealed rank: badge, optional MonogramTile, title, hero number and extra content. */
export const RankCard: React.FC<RankCardProps> = ({theme, rank, monogram, title, heroNumber, children, kitRole = 'hero', style}) => {
  const u = unit(theme);
  const border = Math.max(1, 2 * theme.glass.chip.rimWidthPx) * u;
  const monogramSize = monogram?.size ?? 'lg';
  return (
    <Glass tier="card" theme={theme} kitRole={kitRole} style={{width: '100%', height: '100%', boxSizing: 'border-box', padding: space(theme, 8), borderRadius: radius(theme, 'xxl'), display: 'flex', flexDirection: 'column', gap: space(theme, 5), ...style}}>
      <div style={{display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: space(theme, 5)}}>
        <div style={{display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: space(theme, 12) + space(theme, 1), padding: `${space(theme, 2)}px ${space(theme, 4)}px`, borderRadius: radius(theme, 'pill'), background: theme.colors.accent, ...scaleStyle(theme, 'label', {color: theme.colors.onAccent, weight: 'bold', tabular: true})}}>{rank}</div>
        {monogram && (
          <div style={{flex: 'none', padding: monogram.borderTint ? border : 0, borderRadius: radius(theme, 'lg'), background: monogram.borderTint ? theme.colors.tint[monogram.borderTint] : undefined}}>
            <MonogramTile id={monogram.id} label={monogram.label} size={monogramSize} theme={theme} />
          </div>
        )}
      </div>
      <div style={{...textStyle(theme, 'title', {weight: 'bold'}), minWidth: 0, overflowWrap: 'anywhere'}}>{title}</div>
      <div style={{...scaleStyle(theme, 'hero'), minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap'}}>{heroNumber}</div>
      {children !== undefined && <div style={{marginTop: 'auto', minWidth: 0}}>{children}</div>}
    </Glass>
  );
};
