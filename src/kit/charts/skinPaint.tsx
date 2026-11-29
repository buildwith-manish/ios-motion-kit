import React from 'react';
import {rgba} from '../tokens/color';
import type {Theme} from '../tokens/types';
import {unit} from '../tokens/helpers';
import {skinSpec, type ChartSkin, type PatternName} from './skins';

export interface BodyPaint {
  fill: string;
  fillOpacity: number;
  stroke?: string;
  strokeWidth?: number;
  defs: React.ReactNode[];
  /** Extra overlay (pattern hatch), drawn with the same path. */
  overlay?: string;
}

/** `id` must be unique per mark. Returns paint for a bar / sector / waterfall body; without a skin it is the plain solid fill. */
export const bodyPaint = (theme: Theme, color: string, skin: ChartSkin | undefined, id: string, o: {horizontal?: boolean; pattern?: PatternName} = {}): BodyPaint => {
  const defs: React.ReactNode[] = [];
  const u = unit(theme);
  let overlay: string | undefined;
  if (o.pattern && o.pattern !== 'none') {
    const pid = `${id}-pat`;
    defs.push(patternDef(pid, o.pattern, theme.colors.background.base, u));
    overlay = `url(#${pid})`;
  }
  if (!skin) return {fill: color, fillOpacity: 1, defs, overlay};
  const s = skinSpec(skin);
  const edge = s.edgeOpacity > 0 ? {stroke: rgba(color, s.edgeOpacity), strokeWidth: Math.max(1, s.edgeWidth * 1.5 * u)} : {};
  if (s.fill === 'gradient') {
    const gid = `${id}-grad`;
    defs.push(
      <linearGradient key={gid} id={gid} x1="0" y1="0" x2={o.horizontal ? '1' : '0'} y2={o.horizontal ? '0' : '1'}>
        <stop offset="0" stopColor={color} stopOpacity={s.fillOpacity} />
        <stop offset="1" stopColor={color} stopOpacity={0.55} />
      </linearGradient>,
    );
    return {fill: `url(#${gid})`, fillOpacity: 1, defs, overlay, ...edge};
  }
  if (s.fill === 'none') return {fill: 'none', fillOpacity: 0, defs, overlay, ...edge};
  if (s.fill === 'tint') return {fill: color, fillOpacity: s.fillOpacity, defs, overlay, ...edge};
  return {fill: color, fillOpacity: s.fillOpacity, defs, overlay, ...edge};
};

const patternDef = (id: string, name: PatternName, ink: string, u: number): React.ReactNode => {
  const s = Math.max(6, 8 * u);
  const w = Math.max(1, 1.5 * u);
  const stroke = rgba(ink, 0.55);
  let body: React.ReactNode = null;
  if (name === 'diagonal') body = <path d={`M0 ${s}L${s} 0`} stroke={stroke} strokeWidth={w} />;
  else if (name === 'dots') body = <circle cx={s / 2} cy={s / 2} r={w} fill={stroke} />;
  else if (name === 'cross') body = <path d={`M0 0L${s} ${s}M0 ${s}L${s} 0`} stroke={stroke} strokeWidth={w} />;
  else if (name === 'horizontal') body = <path d={`M0 ${s / 2}H${s}`} stroke={stroke} strokeWidth={w} />;
  else if (name === 'vertical') body = <path d={`M${s / 2} 0V${s}`} stroke={stroke} strokeWidth={w} />;
  return <pattern key={id} id={id} width={s} height={s} patternUnits="userSpaceOnUse">{body}</pattern>;
};
