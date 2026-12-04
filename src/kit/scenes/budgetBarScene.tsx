/**
 * `budgetBar` scene: a section title, one big hero figure (the hero segment's true value, rolling like moneyScene's
 * RollingMoney), the SegmentBar full width, and an optional caption line. Everything shown comes from the scene data.
 * Pure function of `frame`; layout and validation are in `budgetBar.ts`.
 */
import React from 'react';
import {SegmentBar} from '../charts/SegmentBar';
import {heroStartTime} from '../charts/segmentMotion';
import {Glass} from '../glass';
import {Icon} from '../icons';
import {iosSpring, SPRING, SPRING_PRESETS} from '../motion';
import {formatNumber, type FormatSpec} from '../text/format';
import {buildRollSegments, rollValueAt} from '../text/numberRoll';
import {radius, space, textStyle, unit} from '../tokens';
import type {Theme} from '../tokens';
import {budgetBarLayout, budgetBarSpec, budgetBarTimeline} from './budgetBar';
import {SectionTitleContent, choreoStyle, type SceneTemplateProps} from './templates';
import type {BudgetBarSceneData} from './types';

/** A rolling figure printed as formatted text, with the same guard as moneyScene: no digit column rests mid-carry. */
const RollingFigure: React.FC<{time: number; theme: Theme; from?: number; to: number; start: number; duration: number; format: FormatSpec; fontSize: number}> = ({time, theme, from = 0, to, start, duration, format, fontSize}) => (
  <span style={{...textStyle(theme, 'number', {weight: 'bold', tabular: true}), fontSize, lineHeight: 1.05, whiteSpace: 'nowrap'}}>
    {formatNumber(rollValueAt(time, buildRollSegments({from, to, start, duration})), format)}
  </span>
);

const clamp01 = (n: number): number => Math.max(0, Math.min(1, n));

export const BudgetBarScene: React.FC<SceneTemplateProps & {scene: BudgetBarSceneData}> = ({frame, start, theme, scene}) => {
  const u = unit(theme);
  const time = frame / theme.canvas.fps;
  const spec = budgetBarSpec(scene);
  const L = budgetBarLayout(theme, scene);
  const tl = budgetBarTimeline(spec.segments.length, start, scene.choreo === true);
  const spring = (at: number, response: number): number => clamp01(iosSpring(time - at, response));
  /** ChoreoItem for the caption line: the same spring, staying inside 0..1. */
  const captionItem = {start: tl.caption, progress: (): number => spring(tl.caption, SPRING.SMOOTH)};
  const titleP = spring(tl.title, SPRING.SMOOTH);
  const cardP = spring(tl.card, SPRING.GENTLE);
  // The figure lands with the hero segment, so the number and the bar agree.
  const heroLanding = heroStartTime(tl.barStart, spec.segments.length);
  const heroP = Math.max(0, iosSpring(time - heroLanding, SPRING_PRESETS.hero.response, {bounce: SPRING_PRESETS.hero.bounce}));
  const heroValue = L.hero ? L.hero.value : scene.total;
  const heroLabel = L.hero ? L.hero.label : scene.totalLabel ?? 'Total';
  // The card uses the same precision as the bar legend, so "2% of $4,000" and "Left · 2%" never disagree.
  const share = formatNumber(heroValue / scene.total, 'pct');

  return (
    <div style={{position: 'absolute', inset: 0, color: theme.colors.text.primary}}>
      <div data-kit-role="secondary" style={{position: 'absolute', left: L.title.x, top: L.title.y, width: L.title.width, height: L.title.height, display: 'flex', flexDirection: 'column', justifyContent: 'center', opacity: titleP, transform: `translateY(${(1 - titleP) * 18 * u}px)`}}>
        <SectionTitleContent theme={theme} title={scene.title} align="start" />
      </div>
      <div style={{position: 'absolute', left: L.card.x, top: L.card.y, width: L.card.width, height: L.card.height, opacity: cardP, transform: `translateY(${(1 - cardP) * 24 * u}px)`}}>
        <Glass tier="card" theme={theme} kitRole="hero" style={{boxSizing: 'border-box', width: '100%', height: '100%', padding: `${space(theme, 4)}px ${L.card.pad}px`, borderRadius: radius(theme, 'xxl'), display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: space(theme, 2), textAlign: 'center'}}>
          <div style={{...textStyle(theme, 'body', {color: 'secondary', weight: 'bold'}), fontSize: L.card.labelFont, lineHeight: 1.15, maxWidth: '100%', overflowWrap: 'anywhere'}}>{heroLabel}</div>
          <div style={{display: 'flex', alignItems: 'center', gap: space(theme, 3), opacity: Math.min(1, heroP), transform: `scale(${0.94 + 0.06 * Math.min(1, heroP)})`}}>
            <RollingFigure time={time} theme={theme} start={tl.rollAt} duration={tl.rollFor} to={heroValue} format={L.format} fontSize={L.card.valueFont} />
            {heroValue < 0 && <Icon name="arrow-down" tone="negative" size={L.card.valueFont * 0.8} theme={theme} />}
          </div>
          <div style={{...textStyle(theme, 'caption', {color: 'tertiary', tabular: true}), fontSize: L.card.subFont}}>
            {heroValue < 0 ? `${share} over` : `${share} of ${formatNumber(scene.total, L.format)}`}
          </div>
        </Glass>
      </div>
      <div style={{position: 'absolute', left: L.bar.x, top: L.bar.y, width: L.bar.width, height: L.bar.height}}>
        <SegmentBar
          frame={frame}
          start={tl.barStart}
          theme={theme}
          width={L.bar.drawnWidth}
          total={spec.total}
          segments={spec.segments}
          hero={spec.hero}
          minSliverPx={spec.minSliverPx}
          minSliverFraction={spec.minSliverFraction}
          format={L.format}
          magnifier={L.showMagnifier}
          barHeight={L.bar.barHeight}
          heroLine={false}
        />
      </div>
      {L.caption && L.captionText && (
        <div data-kit-role="footer" style={{position: 'absolute', left: L.caption.x, top: L.caption.y, width: L.caption.width, height: L.caption.height, ...textStyle(theme, 'body', {color: 'secondary'}), fontSize: L.caption.fontSize, ...choreoStyle(captionItem, time)}}>
          {L.captionText}
        </div>
      )}
    </div>
  );
};
