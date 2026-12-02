/** Multi-row versus scene: two sides, 3 to 8 rows, a winner per row and an overall result. Everything shown comes from the scene data. */
import React from 'react';
import {emphasisFloor} from '../charts/emphasis';
import {Glass} from '../glass';
import {Icon} from '../icons';
import {formatNumber} from '../text/format';
import {buildRollSegments, rollValueAt} from '../text/numberRoll';
import {radius, space, textStyle, unit} from '../tokens';
import {rgba} from '../tokens/color';
import {MonogramTile} from '../ui/BrandTiles';
import {SceneLayout, SectionTitleContent, type SceneTemplateProps} from './templates';
import {overallLine, resolveOverall, resolveRows, VERSUS_ROLL_FOR, versusMotion, versusRowsLayout, versusTimeline} from './versus';
import type {VersusSceneData, VersusSide} from './types';

/** Opacity the losing side dims to. Never below the theme's contrast-checked dim floor. */
export const VERSUS_DIM_TO = 0.55;

const clip: React.CSSProperties = {whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0};
const clampLines = (lines: number): React.CSSProperties => (lines > 1 ? {display: '-webkit-box', WebkitLineClamp: lines, WebkitBoxOrient: 'vertical', overflow: 'hidden', minWidth: 0, overflowWrap: 'anywhere'} : clip);

export const VersusRowsScene: React.FC<SceneTemplateProps & {scene: VersusSceneData}> = ({frame, start, theme, scene}) => {
  const u = unit(theme);
  const time = frame / theme.canvas.fps;
  const L = versusRowsLayout(theme, scene);
  const rows = resolveRows(scene);
  const overall = resolveOverall(scene);
  const line = overallLine(scene, overall);
  const tl = versusTimeline(rows.length, start);
  const floor = emphasisFloor(theme, VERSUS_DIM_TO);
  const m = versusMotion(time, start, rows.length);
  const overallP = m.overall;
  const dimmed = (p: number): number => 1 - (1 - floor) * p;
  const ring = (color: string, p: number): string => `inset 0 0 0 ${3 * u}px ${rgba(color, p)}`;

  const side = (s: VersusSide, key: 'a' | 'b') => {
    const idle = key === 'a' ? m.idle.sideA : m.idle.sideB;
    const wins = overall.winner === key;
    const loses = overall.winner !== 'tie' && !wins;
    return (
      <div key={key} style={{width: L.valueW, flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: space(theme, 1), boxSizing: 'border-box', padding: `${space(theme, 1)}px ${space(theme, 2)}px`, borderRadius: radius(theme, 'xl'), opacity: m.sides * (loses ? dimmed(overallP) : 1), transform: `translateY(${(1 - m.sides) * 20 * u + idle * 2.5 * u}px)`, boxShadow: wins ? ring(theme.colors.accent, overallP) : undefined}}>
        {s.flag && <MonogramTile id={s.label} label={s.flag.trim()} size="sm" theme={theme} />}
        <div style={{...textStyle(theme, 'body', {weight: 'bold'}), fontSize: L.nameFont, lineHeight: 1.15, textAlign: 'center', width: '100%', overflowWrap: 'anywhere'}}>{s.label}</div>
        {s.pin && (
          <Glass tier="chip" theme={theme} style={{display: 'inline-flex', alignItems: 'center', gap: space(theme, 1), maxWidth: '100%', boxSizing: 'border-box', padding: `${space(theme, 1)}px ${space(theme, 3)}px`, borderRadius: radius(theme, 'pill')}}>
            <Icon name="map-pin" size={L.pinFont} tone="accent" theme={theme} />
            <span style={{...textStyle(theme, 'caption', {color: 'secondary', weight: 'bold'}), fontSize: L.pinFont, lineHeight: 1.15, ...clip}}>{s.pin}</span>
          </Glass>
        )}
      </div>
    );
  };

  const cell = (text: string, wins: boolean, loses: boolean, p: number) => (
    <div style={{width: L.valueW, flex: 'none', boxSizing: 'border-box', display: 'flex', justifyContent: 'center'}}>
      <span style={{...textStyle(theme, 'body', {weight: wins ? 'bold' : 'regular', tabular: true}), fontSize: L.valueFont, lineHeight: 1.1, padding: `${space(theme, 1)}px ${space(theme, 3)}px`, borderRadius: radius(theme, 'pill'), background: wins ? rgba(theme.colors.accent, 0.22 * p) : undefined, opacity: loses ? dimmed(p) : 1, whiteSpace: 'nowrap'}}>{text}</span>
    </div>
  );

  const rowEls = rows.map((r, i) => {
    const decided = m.decided[i];
    const enter = m.rows[i];
    const at = (v: number): string => formatNumber(rollValueAt(time, buildRollSegments({from: 0, to: v, start: tl.roll[i], duration: VERSUS_ROLL_FOR})), r.spec);
    return (
      <div key={r.row.id} style={{display: 'flex', alignItems: 'center', gap: L.colGap, height: L.rowH, boxSizing: 'border-box', borderRadius: radius(theme, 'xl'), background: rgba(theme.colors.text.primary, 0.06), opacity: enter, transform: `translateY(${(1 - enter) * 28 * u + m.idle.rows[i] * 2.5 * u}px) scale(${0.98 + 0.02 * enter})`}}>
        <div style={{...textStyle(theme, 'body', {color: 'secondary', weight: 'bold'}), fontSize: L.labelFont, width: L.labelW, flex: 'none', boxSizing: 'border-box', padding: `0 ${space(theme, 3)}px`, lineHeight: 1.1, ...clampLines(L.labelLines)}}>{r.row.label}</div>
        {cell(at(r.row.a), r.verdict.winner === 'a', r.verdict.winner === 'b', decided)}
        {cell(at(r.row.b), r.verdict.winner === 'b', r.verdict.winner === 'a', decided)}
      </div>
    );
  });

  const overallCard = (
    <Glass tier="card" theme={theme} kitRole="hero" style={{boxSizing: 'border-box', width: L.portrait ? '100%' : L.overallW, flex: L.portrait ? 'none' : '0 0 auto', alignSelf: 'stretch', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: L.pad, borderRadius: radius(theme, 'xxl'), textAlign: 'center', opacity: overallP, transform: `translateY(${m.idle.overall * 3 * u}px) scale(${(0.9 + 0.1 * overallP) * (1 + 0.05 * m.pulse)})`, boxShadow: overall.winner === 'tie' ? undefined : ring(theme.colors.accent, overallP)}}>
      <div style={{...textStyle(theme, 'body', {weight: 'bold'}), fontSize: L.overallFont, lineHeight: 1.1}}>{line}</div>
    </Glass>
  );

  return (
    <SceneLayout frame={frame} start={start} theme={theme} align="start">
      <div data-kit-role="secondary" style={{minHeight: L.titleH, display: 'flex', flexDirection: 'column', justifyContent: 'center', opacity: m.title, transform: `translateY(${(1 - m.title) * 18 * u}px)`}}>
        <SectionTitleContent theme={theme} title={scene.title} align="start" />
      </div>
      <div style={{display: 'flex', flexDirection: L.portrait ? 'column' : 'row', gap: L.gap, alignItems: 'stretch', transform: `translate(${m.drift.x * u}px, ${m.drift.y * u}px) scale(${m.drift.scale})`}}>
        <Glass tier="card" theme={theme} kitRole="secondary" style={{boxSizing: 'border-box', width: L.cardW, flex: 'none', padding: L.pad, borderRadius: radius(theme, 'xxl')}}>
          <div style={{display: 'flex', alignItems: 'flex-start', gap: L.colGap, height: L.headerH, marginBottom: L.headerGap}}>
            <div style={{width: L.labelW, flex: 'none'}} />
            {side(scene.a, 'a')}
            {side(scene.b, 'b')}
          </div>
          <div style={{display: 'flex', flexDirection: 'column', gap: L.rowGap}}>{rowEls}</div>
        </Glass>
        {overallCard}
      </div>
    </SceneLayout>
  );
};
