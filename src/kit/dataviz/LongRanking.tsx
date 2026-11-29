/** Windowed ranking for 20-60 rows: glass pill rows, at most 8 visible, non-highlight rows dimmed. */
import React from 'react';
import {Glass} from '../glass';
import {enterStack} from '../motion';
import {formatNumber, type FormatPresetName, type FormatSpec} from '../text/format';
import {consistentFormat} from '../text/consistentFormat';
import {radius, space, textStyle, unit, type Theme} from '../tokens';
import {rgba} from '../tokens/color';
import {rankWindow} from './rankWindow';

export interface LongRankingRow {id: string; label: string; value: number}
export interface LongRankingProps {
  frame: number;
  start?: number;
  theme: Theme;
  /** In display order: row i is rank i + 1. */
  rows: readonly LongRankingRow[];
  highlight?: string;
  format?: FormatPresetName | FormatSpec;
  width: number;
  /** Row pitch in px; default fits 36 px labels. */
  rowHeight?: number;
  visible?: number;
  scrollDuration?: number;
}

export const LongRanking: React.FC<LongRankingProps> = ({frame, start = 0, theme, rows, highlight, format = 'int', width, rowHeight, visible, scrollDuration}) => {
  const u = unit(theme);
  const time = frame / theme.canvas.fps;
  const font = Math.max(36, 36 * u);
  const pitch = rowHeight ?? font * 2;
  const w = rankWindow(rows.length, rows.findIndex((r) => r.id === highlight), time, {visible, start: start + 0.6, duration: scrollDuration});
  const spec = consistentFormat(rows.map((r) => r.value), format);
  const enter = enterStack(w.visible + 1, {start, stagger: 0.06});
  const first = Math.floor(w.offset);
  const initial = Math.floor(rankWindow(rows.length, rows.findIndex((r) => r.id === highlight), 0, {visible}).offset);
  return (
    <div style={{position: 'relative', width, height: pitch * w.visible, overflow: 'hidden'}}>
      {rows.slice(first, first + w.visible + 1).map((row, k) => {
        const i = first + k;
        const on = row.id === highlight;
        const p = Math.max(0, Math.min(1, enter[Math.max(0, Math.min(w.visible, i - initial))].progress(time)));
        return (
          <div key={row.id} style={{position: 'absolute', left: 0, right: 0, top: (i - w.offset) * pitch, height: pitch, paddingBottom: space(theme, 2), boxSizing: 'border-box', opacity: p * (highlight && !on ? 0.5 : 1), transform: `translateY(${(1 - p) * 18}px)`}}>
            <Glass tier="pill" theme={theme} radius={radius(theme, 'pill')} style={{width: '100%', height: '100%'}}>
              <div style={{...textStyle(theme, 'body', {weight: 'bold', tabular: true}), fontSize: font, lineHeight: 1.1, height: '100%', display: 'flex', alignItems: 'center', gap: space(theme, 4), padding: `0 ${space(theme, 5)}px`, boxSizing: 'border-box', background: on ? rgba(theme.colors.accent, 0.28) : undefined}}>
                <span style={{minWidth: font * 1.8, color: on ? theme.colors.text.primary : theme.colors.text.secondary}}>{i + 1}</span>
                <span style={{flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{row.label}</span>
                <span>{formatNumber(row.value, spec)}</span>
              </div>
            </Glass>
          </div>
        );
      })}
    </div>
  );
};
