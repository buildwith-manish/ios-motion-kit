import React from 'react';
import {Glass} from '../glass';
import {styleOf} from '../styles';
import {radius, safeRect, space, unit} from '../tokens';
import type {Theme} from '../tokens';
import {formatOfCanvas, layoutGeometry} from './geometry';
import {SLOT_ROLE, type LayoutGeometry, type LayoutName, type SlotContent, type SlotName, type SlotPlacement} from './types';

export interface LayoutFrameProps {
  theme: Theme;
  /** A concrete layout (`default` is drawn by the scene template itself, not here). */
  layout: Exclude<LayoutName, 'default'>;
  /** Slot content, or a function of the resolved geometry (to size charts and text to their slot). */
  content: SlotContent | ((g: LayoutGeometry) => SlotContent);
}

const slotStyle = (p: SlotPlacement, dx: number, dy: number, theme: Theme): React.CSSProperties => ({
  position: 'absolute',
  left: p.x + dx,
  top: p.y + dy,
  width: p.width,
  height: p.height,
  boxSizing: 'border-box',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  alignItems: p.align === 'center' ? 'center' : 'stretch',
  textAlign: p.align === 'center' ? 'center' : 'left',
  gap: space(theme, 3),
  minWidth: 0,
  color: theme.colors.text.primary,
});

/**
 * Generic slot frame: lays `title`, `hero`, `support` and `footer` out for one layout and the theme's canvas format.
 * Each slot is tagged `data-kit-role` (hero / secondary / footer), so layout lint and the scene budget run unchanged.
 * Scene templates (and later chart scenes) adopt a layout by passing their pieces as slot content.
 * @example <LayoutFrame theme={theme} layout="split" content={{title: 'Rent', hero: <Chart />, support: <BigNumber />}} />
 */
export const LayoutFrame: React.FC<LayoutFrameProps> = ({theme, layout, content}) => {
  const safe = safeRect(theme, 'title');
  const pad = layout === 'fullBleed' ? space(theme, 6) : 0;
  const g = layoutGeometry(layout, formatOfCanvas(theme.canvas), safe.width - pad * 2, safe.height - pad * 2, space(theme, 5));
  const c = typeof content === 'function' ? content(g) : content;
  const slot = (name: SlotName, node: React.ReactNode) => {
    const p = g[name];
    if (!p || node === undefined || node === null) return null;
    return <div key={name} data-kit-role={SLOT_ROLE[name]} data-kit-slot={name} style={slotStyle(p, pad, pad, theme)}>{node}</div>;
  };
  return (
    <div data-kit-layout={layout} style={{position: 'absolute', left: safe.left, top: safe.top, width: safe.width, height: safe.height}}>
      {g.bleed && <Glass tier={styleOf(theme).glassTier} theme={theme} width={safe.width} height={safe.height} style={{position: 'absolute', left: 0, top: 0, borderRadius: radius(theme, 'xxl')}} />}
      {slot('title', c.title)}
      {slot('hero', c.hero)}
      {slot('support', c.support)}
      {slot('footer', c.footer)}
    </div>
  );
};

/** Unit-scaled helper for slot content: design px of a slot rect. */
export const slotDesignWidth = (theme: Theme, p: Pick<SlotPlacement, 'width'>): number => p.width / unit(theme);
