/** Bump chart: rank at two or more stages, rounded moving lines, one highlighted item. */
import React from 'react';
import {iosEase} from '../motion/ios';
import {textStyle, unit, type Theme} from '../tokens';
import {rankLineUpTo, rankPoints, type RankItem} from './rankPath';

export interface RankChangeProps {
  frame: number;
  start?: number;
  theme: Theme;
  items: readonly RankItem[];
  stages: readonly string[];
  highlight?: string;
  width: number;
  height: number;
  /** Seconds the lines take to travel all stages. */
  duration?: number;
}

export const RankChange: React.FC<RankChangeProps> = ({frame, start = 0, theme, items, stages, highlight, width, height, duration = 2}) => {
  const u = unit(theme);
  const font = Math.max(36, 36 * u);
  const labelW = width * 0.28;
  const top = font * 1.8;
  const plotW = width - 2 * labelW;
  const plotH = Math.max(1, height - top - font);
  const maxRank = Math.max(1, ...items.flatMap((i) => i.ranks));
  const raw = (frame / theme.canvas.fps - start) / duration;
  const p = iosEase(Math.max(0, Math.min(1, raw)));
  const opacity = Math.max(0, Math.min(1, raw * duration * 3));
  const text: React.CSSProperties = {...textStyle(theme, 'body', {weight: 'bold'}), position: 'absolute', fontSize: font, lineHeight: `${font * 1.2}px`, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', width: labelW - font * 0.5};
  const ordered = [...items].sort((a, b) => Number(a.id === highlight) - Number(b.id === highlight));
  return (
    <div style={{position: 'relative', width, height, opacity}}>
      {stages.map((s, i) => (
        <div key={s} style={{...textStyle(theme, 'caption', {color: 'secondary', weight: 'bold'}), position: 'absolute', top: 0, fontSize: font, width: labelW, left: labelW + (stages.length > 1 ? (i / (stages.length - 1)) * plotW : 0) - labelW / 2, textAlign: 'center', whiteSpace: 'nowrap'}}>{s}</div>
      ))}
      <svg width={width} height={height} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
        {ordered.map((item) => {
          const line = rankLineUpTo(rankPoints(item.ranks, maxRank, plotW, plotH), p);
          if (!line.length) return null;
          const on = item.id === highlight;
          const tip = line[line.length - 1];
          const color = on ? theme.colors.accent : theme.colors.text.tertiary;
          return (
            <g key={item.id} transform={`translate(${labelW} ${top + font * 0.5})`}>
              <polyline points={line.map((q) => `${q.x},${q.y}`).join(' ')} fill="none" stroke={color} strokeWidth={(on ? 12 : 6) * u} strokeLinecap="round" strokeLinejoin="round" />
              <circle cx={tip.x} cy={tip.y} r={(on ? 14 : 8) * u} fill={color} />
            </g>
          );
        })}
      </svg>
      {items.map((item) => {
        const pts = rankPoints(item.ranks, maxRank, plotW, plotH);
        const dim = highlight && item.id !== highlight ? 0.6 : 1;
        return (
          <React.Fragment key={item.id}>
            <div style={{...text, left: 0, top: top + pts[0].y - font * 0.1, textAlign: 'right', opacity: dim}}>{item.ranks[0]}. {item.label}</div>
            <div style={{...text, right: 0, top: top + pts[pts.length - 1].y - font * 0.1, opacity: dim * Math.max(0, p * 4 - 3)}}>{item.ranks[item.ranks.length - 1]}. {item.label}</div>
          </React.Fragment>
        );
      })}
    </div>
  );
};
