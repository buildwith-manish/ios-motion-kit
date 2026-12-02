/** Ranked countdown (#10 to #1): the `ranking` scene with `items`. Everything shown comes from the scene data. */
import React from 'react';
import {emphasisFloor} from '../charts/emphasis';
import {tickerStateAt, type TickerStep} from '../dataviz/flip';
import {Glass} from '../glass';
import {Icon} from '../icons';
import {TILE_GRID_CELLS, tileGridLayout} from '../map/tileGridLayout';
import {emphasize, iosSpring, SPRING} from '../motion';
import {CountdownRail} from '../production/CountdownRail';
import {formatNumber} from '../text/format';
import {buildRollSegments, rollValueAt} from '../text/numberRoll';
import {radius, safeRect, space, textStyle, unit} from '../tokens';
import type {Theme} from '../tokens';
import {rgba} from '../tokens/color';
import {RANK_HERO_ROLL_FOR, RANK_ROLL_FOR, rankTimeline, resolveRankReveal, type RankedItem} from './rankReveal';
import {rankCityText, rankRevealLayout, rankShapeKind, rankStateCode, RANK_SCALE, type RankRevealLayout} from './rankRevealLayout';
import type {SceneTemplateProps} from './templates';
import type {RankingSceneData} from './types';

/** Opacity other rows dim to when #1 lands. Never below the theme's contrast-checked dim floor. */
export const RANK_DIM_TO = 0.55;

const clamp01 = (n: number): number => Math.max(0, Math.min(1, n));
const clip: React.CSSProperties = {whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0};
/** 0 for rank 1, 1 for rank 2, 2 for rank 3, 3 for the rest. */
const tier = (rank: number): 0 | 1 | 2 | 3 => (rank <= 3 ? ((rank - 1) as 0 | 1 | 2) : 3);

/** The item's shape: a state on the US tile map, a city pin chip, or an icon. `p` is its 0..1 entrance. */
const RankShape: React.FC<{theme: Theme; ranked: RankedItem; L: RankRevealLayout; p: number}> = ({theme, ranked, L, p}) => {
  const u = unit(theme);
  const item = ranked.item;
  const kind = rankShapeKind(item);
  const box: React.CSSProperties = {width: L.shapeW, height: L.shapeH, flex: 'none', position: 'relative', opacity: p, transform: `scale(${0.9 + 0.1 * p})`};
  if (kind === 'state') {
    const code = rankStateCode(item) as string;
    const grid = tileGridLayout({x0: 0, y0: 0, x1: L.shapeW, y1: L.shapeH}, 0.14);
    return (
      <div style={box}>
        {grid.tiles.map((t) => {
          const on = t.id === code;
          return <div key={t.id} style={{position: 'absolute', left: t.x, top: t.y, width: t.size, height: t.size, borderRadius: t.size * 0.24, background: on ? 'transparent' : rgba(theme.colors.text.tertiary, 0.3)}} />;
        })}
        {grid.tiles.filter((t) => t.id === code).map((t) => {
          const s = 1.9 + 0.1 * p;
          return (
            <div key={`on-${t.id}`} style={{position: 'absolute', left: t.x, top: t.y, width: t.size, height: t.size, borderRadius: t.size * 0.24, background: theme.colors.accent, color: theme.colors.onAccent, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${s})`, ...textStyle(theme, 'caption', {weight: 'bold'}), fontSize: (28 * u) / s, lineHeight: 1}}>{code}</div>
          );
        })}
      </div>
    );
  }
  if (kind === 'city') {
    return (
      <div style={{...box, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        <Glass tier="chip" theme={theme} style={{display: 'inline-flex', alignItems: 'center', gap: space(theme, 2), maxWidth: '100%', boxSizing: 'border-box', padding: `${space(theme, 2)}px ${space(theme, 4)}px`, borderRadius: radius(theme, 'pill')}}>
          <Icon name="map-pin" size={32 * u} tone="accent" theme={theme} />
          <span style={{...textStyle(theme, 'body', {weight: 'bold'}), fontSize: 28 * u, lineHeight: 1.15, ...clip}}>{rankCityText(item)}</span>
        </Glass>
      </div>
    );
  }
  if (kind === 'icon') {
    const side = Math.min(L.shapeW, L.shapeH);
    return (
      <div style={{...box, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        <Glass tier="chip" theme={theme} style={{width: side, height: side, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: radius(theme, 'xxl')}}>
          <Icon name={item.icon as NonNullable<typeof item.icon>} size={side * 0.56} tone="accent" theme={theme} />
        </Glass>
      </div>
    );
  }
  return <div style={box} />;
};

export const RankRevealScene: React.FC<SceneTemplateProps & {scene: RankingSceneData}> = ({frame, start, theme, scene}) => {
  const u = unit(theme);
  const time = frame / theme.canvas.fps;
  const safe = safeRect(theme, 'title');
  const rv = resolveRankReveal(scene);
  const L = rankRevealLayout(theme, scene, rv);
  const tl = rankTimeline(rv.count, start);
  const n = rv.count;
  const spring = (at: number, response: number): number => clamp01(iosSpring(time - at, response));
  const floor = emphasisFloor(theme, RANK_DIM_TO);

  // Which reveal is current: the last one whose second has passed.
  let cur = -1;
  tl.reveals.forEach((at, k) => {
    if (at <= time) cur = k;
  });
  const dim = spring(tl.hero + 0.15, SPRING.SNAPPY);
  const rowOpacity = (rank: number): number => (rank === 1 ? 1 : 1 - (1 - floor) * dim);

  const titleP = spring(start + 0.05, SPRING.SMOOTH);
  const cardsP = spring(tl.cards, SPRING.GENTLE);

  // The running list re-ranks with FLIP: each reveal adds the new best-so-far row at the top and the others slide down.
  const rankById = new Map(rv.ranked.map((r) => [r.item.id, r.rank]));
  const itemById = new Map(rv.ranked.map((r) => [r.item.id, r.item]));
  const steps: TickerStep[] = tl.reveals.map((at, k) => ({
    at: at + 0.2,
    rows: rv.revealOrder.slice(0, k + 1).map((r) => ({id: r.item.id, label: r.item.name, value: r.item.value})).reverse(),
  }));
  const listRows = tickerStateAt(steps, time, {response: 0.6, enterSlots: -0.6, rollFirst: false, swapDelay: 0});

  const heroContent = (k: number, visible: number) => {
    const ranked = rv.revealOrder[k];
    const at = tl.reveals[k];
    const top = ranked.rank === 1;
    const rankP = clamp01(iosSpring(time - at, 0.7, {bounce: 0.15}));
    const nameP = spring(at + 0.1, SPRING.SMOOTH);
    const valueP = spring(at + 0.18, SPRING.SMOOTH);
    const shapeP = spring(at + 0.14, SPRING.SMOOTH);
    const rollFor = top ? RANK_HERO_ROLL_FOR : RANK_ROLL_FOR;
    const value = formatNumber(rollValueAt(time, buildRollSegments({from: 0, to: ranked.item.value, start: at + 0.15, duration: rollFor})), rv.spec);
    const pulse = top ? Math.max(0, emphasize(at + 0.1).progress(time)) : 0;
    return (
      <div key={ranked.item.id} style={{position: 'absolute', left: L.heroPad, top: L.heroPad, right: L.heroPad, bottom: L.heroPad, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', opacity: visible}}>
        <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: L.gap}}>
          <div style={{...textStyle(theme, 'number', {weight: 'bold', tabular: true}), fontSize: L.rankFont, lineHeight: 1, color: ranked.rank <= 3 ? theme.colors.accent : theme.colors.text.primary, opacity: Math.min(1, rankP * 1.6), transform: `scale(${(0.8 + 0.2 * rankP) * (1 + 0.05 * pulse)})`, transformOrigin: 'left center', whiteSpace: 'nowrap'}}>#{ranked.rank}</div>
          {L.hasShape && <RankShape theme={theme} ranked={ranked} L={L} p={shapeP} />}
        </div>
        <div style={{display: 'flex', alignItems: 'center', gap: space(theme, 3), opacity: nameP, transform: `translateY(${(1 - nameP) * 22 * u}px)`}}>
          {ranked.item.icon && rankShapeKind(ranked.item) !== 'icon' && <Icon name={ranked.item.icon} size={L.nameFont} tone="accent" theme={theme} />}
          <div style={{...textStyle(theme, 'body', {weight: 'bold'}), fontSize: L.nameFont, lineHeight: 1.1, minWidth: 0, overflowWrap: 'anywhere'}}>{ranked.item.name}</div>
        </div>
        <div style={{...textStyle(theme, 'number', {weight: 'bold', tabular: true}), fontSize: L.valueFont, lineHeight: 1, opacity: valueP, transform: `translateY(${(1 - valueP) * 22 * u}px)`, whiteSpace: 'nowrap'}}>{value}</div>
      </div>
    );
  };

  const heroEls: React.ReactNode[] = [];
  if (cur >= 0) {
    if (cur > 0) heroEls.push(heroContent(cur - 1, 1 - clamp01((time - tl.reveals[cur]) / 0.22)));
    heroEls.push(heroContent(cur, 1));
  }
  const heroTop = cur >= 0 && rv.revealOrder[cur].rank === 1;
  const ring = (p: number): string => `inset 0 0 0 ${3 * u}px ${rgba(theme.colors.accent, p)}, 0 ${10 * u}px ${34 * u}px ${rgba(theme.colors.accent, 0.3 * p)}`;
  const heroRing = heroTop ? spring(tl.hero + 0.1, SPRING.GENTLE) : 0;

  const listEls = listRows.map((s) => {
    const rank = rankById.get(s.id) as number;
    const item = itemById.get(s.id)!;
    const t = tier(rank);
    const chip = L.rowH * RANK_SCALE.chip[t];
    const textScale = RANK_SCALE.text[t];
    const topRing = t === 0 ? ring(spring(tl.hero + 0.1, SPRING.GENTLE)) : t < 3 ? `inset 0 0 0 ${2 * u}px ${rgba(theme.colors.accent, t === 1 ? 0.6 : 0.4)}` : undefined;
    return (
      <div key={s.id} style={{position: 'absolute', left: 0, top: 0, width: L.listW - 2 * L.listPad, height: L.rowH, transform: `translateY(${s.slot * L.pitch}px)`, opacity: s.opacity * rowOpacity(rank), zIndex: 10 - rank}}>
        <div style={{display: 'flex', alignItems: 'center', gap: L.colGap, height: '100%', boxSizing: 'border-box', padding: `0 ${space(theme, 3)}px 0 ${(L.rowH - chip) / 2}px`, borderRadius: radius(theme, 'xl'), background: rgba(theme.colors.text.primary, t === 3 ? 0.06 : 0.1), boxShadow: topRing}}>
          <div style={{width: chip, height: chip, flex: 'none', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: t === 0 ? theme.colors.accent : t < 3 ? rgba(theme.colors.accent, 0.24) : rgba(theme.colors.text.primary, 0.12), color: t === 0 ? theme.colors.onAccent : theme.colors.text.primary, ...textStyle(theme, 'number', {weight: 'bold', tabular: true}), fontSize: L.rowFont * textScale, lineHeight: 1}}>{rank}</div>
          {item.icon && <Icon name={item.icon} size={L.rowIcon} tone={t < 3 ? 'accent' : 'secondary'} theme={theme} />}
          <div style={{...textStyle(theme, 'body', {weight: 'bold'}), fontSize: L.rowFont * textScale, lineHeight: 1.1, width: L.rowNameW, flex: 'none', ...clip}}>{item.name}</div>
          <div style={{...textStyle(theme, 'body', {weight: 'bold', tabular: true}), fontSize: L.rowFont * textScale, lineHeight: 1.1, width: L.rowValueW, flex: 'none', textAlign: 'right', whiteSpace: 'nowrap'}}>{formatNumber(s.value, rv.spec)}</div>
        </div>
      </div>
    );
  });

  // CountdownRail (opt-in): lit in step with the reveals, in the header band's reserved corner.
  const railNumbers = Array.from({length: n}, (_, i) => n - i);
  const railCur = Math.max(0, cur);
  const rail = scene.rail ? (
    <div style={{position: 'absolute', top: 0, right: 0, width: L.railW, height: L.railH}}>
      <CountdownRail frame={frame} theme={theme} numbers={railNumbers} current={rv.revealOrder[railCur].rank} at={tl.reveals[railCur]} prev={railCur > 0 ? rv.revealOrder[railCur - 1].rank : undefined} corner={false} style={{position: 'absolute', right: 0, top: 0}} />
    </div>
  ) : null;

  return (
    <div style={{position: 'absolute', left: safe.left, top: safe.top, width: safe.width, height: safe.height, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: L.gap}}>
      <div style={{position: 'relative', height: L.headerH, flex: 'none'}}>
        <div data-kit-role="secondary" style={{position: 'absolute', left: 0, bottom: 0, width: L.titleW, opacity: titleP, transform: `translateY(${(1 - titleP) * 18 * u}px)`}}>
          <div style={{...textStyle(theme, 'title', {weight: 'bold'}), fontSize: L.titleFont, lineHeight: 1.06, maxWidth: '100%'}}>{scene.title}</div>
        </div>
        {rail}
      </div>
      <div style={{display: 'flex', flexDirection: L.portrait ? 'column' : 'row', gap: L.gap, flex: 'none', height: L.mainH, alignItems: 'flex-start'}}>
        <Glass tier="card" theme={theme} kitRole="hero" style={{position: 'relative', boxSizing: 'border-box', width: L.heroW, height: L.heroH, flex: 'none', borderRadius: radius(theme, 'xxl'), opacity: cardsP, transform: `scale(${0.97 + 0.03 * cardsP})`, boxShadow: heroTop ? ring(heroRing) : undefined}}>
          {heroEls}
        </Glass>
        <Glass tier="card" theme={theme} kitRole="secondary" style={{position: 'relative', boxSizing: 'border-box', width: L.listW, height: L.listH, flex: 'none', borderRadius: radius(theme, 'xxl'), opacity: cardsP, transform: `scale(${0.97 + 0.03 * cardsP})`}}>
          <div style={{position: 'absolute', left: L.listPad, top: L.listOffset, width: L.listW - 2 * L.listPad, height: n * L.pitch - L.rowGap}}>{listEls}</div>
        </Glass>
      </div>
    </div>
  );
};
