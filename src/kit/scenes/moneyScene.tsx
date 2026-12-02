/** Money breakdown: the same data as a waterfall, a donut or a stacked bar, ending on what is left. Everything shown comes from the scene data. */
import React from 'react';
import {emphasisFloor} from '../charts/emphasis';
import {SectorMark} from '../charts/SectorMark';
import {StackedBar} from '../charts/StackedBar';
import {WaterfallRows} from '../charts/Waterfall';
import {toneColor} from '../dataviz/common';
import {Glass} from '../glass';
import {formatNumber, type FormatSpec} from '../text/format';
import {buildRollSegments, rollValueAt} from '../text/numberRoll';
import {radius, space, textStyle, unit} from '../tokens';
import {rgba} from '../tokens/color';
import {LEFT_ID, moneyColors, moneyLayout, moneyListEntries, moneyModel, moneyMotion, TOTAL_ID} from './money';
import {SectionTitleContent, type SceneTemplateProps} from './templates';
import type {MoneyBreakdownSceneData} from './types';
import type {Theme} from '../tokens';

/** Opacities slices dim to behind a highlight: bars may fade further than text, which must stay readable. */
export const MONEY_BAR_DIM_TO = 0.35;
export const MONEY_TEXT_DIM_TO = 0.72;

const oneLine: React.CSSProperties = {whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0};

/**
 * A rolling figure printed as formatted text. Not NumberText: its digit columns can rest part-way through a carry
 * (970 after rolling down from 4,200 reads as 1,970), which a money figure must never do.
 */
const RollingMoney: React.FC<{time: number; theme: Theme; from?: number; to: number; start: number; duration: number; format: FormatSpec; fontSize: number}> = ({time, theme, from = 0, to, start, duration, format, fontSize}) => (
  <span style={{...textStyle(theme, 'body', {weight: 'bold', tabular: true}), fontSize, lineHeight: 1.12, whiteSpace: 'nowrap'}}>{formatNumber(rollValueAt(time, buildRollSegments({from, to, start, duration})), format)}</span>
);

const twoLines: React.CSSProperties = {display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere'};

export const MoneyScene: React.FC<SceneTemplateProps & {scene: MoneyBreakdownSceneData}> = ({frame, start, theme, scene}) => {
  const u = unit(theme);
  const time = frame / theme.canvas.fps;
  const model = moneyModel(scene);
  const L = moneyLayout(theme, model);
  const entries = moneyListEntries(model);
  const colors = moneyColors(theme, model.segments);
  const motion = moneyMotion(time, start, scene.duration, model);
  const barFloor = emphasisFloor(theme, MONEY_BAR_DIM_TO);
  const textFloor = emphasisFloor(theme, MONEY_TEXT_DIM_TO);
  /** 1 for the highlighted part (and when nothing is highlighted), easing to `floor` for the rest. */
  const dim = (id: string, floor: number): number => (!model.highlight || id === model.highlight || id === LEFT_ID ? 1 : 1 - (1 - floor) * motion.highlight);
  const colorOf = (id: string): string => {
    if (id === TOTAL_ID) return rgba(theme.colors.text.secondary, 0.55);
    if (id === LEFT_ID) return toneColor(theme, 'positive');
    return colors[model.segments.findIndex((x) => x.id === id)];
  };

  const legend = (
    <div style={{width: L.list.width, display: 'flex', flexDirection: 'column', gap: L.list.rowGap}}>
      {entries.map((e, i) => {
        const p = motion.items[i];
        const shown = Math.max(0, Math.min(1, p));
        return (
          <div key={e.id} style={{display: 'flex', alignItems: 'center', gap: L.list.colGap, height: L.list.rowH, opacity: shown * dim(e.id, textFloor), transform: `translateY(${(1 - p) * 24 * u + motion.idle.items[i] * 1.5 * u}px)`}}>
            <span style={{width: L.list.labelFont * 0.55, height: L.list.labelFont * 0.55, flex: 'none', borderRadius: '50%', background: colorOf(e.id)}} />
            <div style={{...textStyle(theme, 'body', {weight: 'bold'}), width: L.list.labelW, flex: 'none', fontSize: L.list.labelFont, lineHeight: 1.1, ...(L.list.labelLines > 1 ? twoLines : oneLine)}}>{e.label}</div>
            <div style={{width: L.list.valueW, flex: 'none', display: 'flex', justifyContent: 'flex-end', whiteSpace: 'nowrap'}}>
              <RollingMoney time={time} theme={theme} start={motion.timeline.items[i]} duration={0.6} to={e.value} format={model.spec} fontSize={L.list.valueFont} />
            </div>
          </div>
        );
      })}
    </div>
  );

  let chart: React.ReactNode;
  if (model.style === 'waterfall') {
    chart = (
      <WaterfallRows
        frame={frame}
        theme={theme}
        max={model.total}
        format={model.spec}
        width={L.innerW}
        rowHeight={L.list.rowH}
        rowGap={L.list.rowGap}
        columnGap={L.list.colGap}
        labelWidth={L.list.labelW}
        valueWidth={L.list.valueW}
        labelFont={L.list.labelFont}
        labelLines={L.list.labelLines}
        valueFont={L.list.valueFont}
        rows={entries.map((e, i) => {
          const seg = model.segments.find((x) => x.id === e.id);
          return {
            id: e.id,
            label: e.label,
            value: e.value,
            from: seg ? seg.from : 0,
            to: seg ? seg.to : e.id === TOTAL_ID ? model.total : model.left,
            color: colorOf(e.id),
            progress: motion.items[i],
            barOpacity: dim(e.id, barFloor),
            textOpacity: dim(e.id, textFloor),
            shift: motion.idle.items[i] * 2 * u,
            rollAt: motion.timeline.items[i],
          };
        })}
      />
    );
  } else if (model.style === 'donut') {
    const remainder = model.centre === 'remainder';
    chart = (
      <div style={{display: 'flex', flexDirection: L.donut.stacked ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', gap: L.donut.stacked ? L.gap : space(theme, 8)}}>
        <SectorMark
          theme={theme}
          size={L.donut.size}
          thickness={L.donut.thickness}
          data={model.segments.map((x, i) => ({label: x.label, value: x.amount, color: colors[i]}))}
          progress={motion.items}
          opacities={model.segments.map((x, i) => dim(x.id, barFloor) * (1 - 0.06 * (0.5 - 0.5 * motion.idle.items[i])))}
          style={{flex: 'none'}}
          center={
            <>
              <div style={{...textStyle(theme, 'caption', {color: 'secondary', weight: 'bold'}), fontSize: L.donut.captionFont, maxWidth: '86%', textAlign: 'center', ...oneLine}}>{remainder ? model.leftLabel : model.totalLabel}</div>
              <RollingMoney time={time} theme={theme} start={motion.timeline.items[0]} duration={motion.timeline.hero - motion.timeline.items[0]} from={remainder ? model.total : 0} to={remainder ? model.left : model.total} format={model.spec} fontSize={L.donut.font} />
            </>
          }
        />
        {legend}
      </div>
    );
  } else {
    chart = (
      <div style={{display: 'flex', flexDirection: 'column', gap: L.bar.gap}}>
        <StackedBar
          frame={frame}
          theme={theme}
          width={L.innerW}
          barHeight={L.bar.height}
          legend={false}
          parts={model.segments.map((x) => ({id: x.id, label: x.label, value: x.amount}))}
          colors={colors}
          progress={motion.items}
          opacities={model.segments.map((x, i) => dim(x.id, barFloor) * (1 - 0.06 * (0.5 - 0.5 * motion.idle.items[i])))}
        />
        {legend}
      </div>
    );
  }

  const share = formatNumber(model.left / model.total, {preset: 'pct', decimals: 0});
  const hero = motion.hero;
  return (
    <div style={{position: 'absolute', left: L.left, top: L.top, width: L.width, height: L.height, display: 'flex', flexDirection: 'column', gap: L.gap, color: theme.colors.text.primary, transform: `scale(${motion.camera})`, transformOrigin: '50% 50%'}}>
      <div data-kit-role="secondary" style={{height: L.titleH, flex: 'none', display: 'flex', flexDirection: 'column', justifyContent: 'center', opacity: motion.title, transform: `translateY(${(1 - motion.title) * 18 * u}px)`}}>
        <SectionTitleContent theme={theme} title={model.title} align="start" />
      </div>
      <div style={{display: 'flex', flexDirection: L.portrait ? 'column' : 'row', gap: L.gap}}>
        <div style={{opacity: motion.card, transform: `translateY(${(1 - motion.card) * 24 * u}px)`, flex: 'none'}}>
          <Glass tier="card" theme={theme} kitRole="secondary" style={{boxSizing: 'border-box', width: L.cardW, height: L.cardH, padding: L.pad, borderRadius: radius(theme, 'xxl'), display: 'flex', flexDirection: 'column', justifyContent: 'center'}}>
            {chart}
          </Glass>
        </div>
        <div style={{width: L.heroW, height: L.heroH, flex: 'none', opacity: Math.min(1, hero), transform: `translateY(${(1 - hero) * 32 * u + motion.idle.hero * 3 * u}px) scale(${0.94 + 0.06 * Math.min(1, hero)})`}}>
          <Glass tier="card" theme={theme} kitRole="hero" style={{boxSizing: 'border-box', width: '100%', height: '100%', padding: `${space(theme, 4)}px ${L.pad}px`, borderRadius: radius(theme, 'xxl'), display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: space(theme, 2), textAlign: 'center', boxShadow: `inset 0 0 0 ${3 * u}px ${rgba(toneColor(theme, 'positive'), Math.min(1, hero))}`}}>
            <div style={{...textStyle(theme, 'body', {color: 'secondary', weight: 'bold'}), fontSize: L.heroCaptionFont, lineHeight: 1.15, maxWidth: '100%', overflowWrap: 'anywhere'}}>{model.leftLabel}</div>
            {/* The landing pulse is on the figure only, so the card never grows past the safe area. */}
            <div style={{transform: `scale(${1 + 0.06 * motion.pulse})`}}>
              <RollingMoney time={time} theme={theme} start={motion.timeline.hero} duration={motion.timeline.rollFor} from={model.total} to={model.left} format={model.spec} fontSize={L.heroFont} />
            </div>
            <div style={{...textStyle(theme, 'body', {color: 'secondary'}), fontSize: L.heroSubFont, lineHeight: 1.15}}>{share} of {formatNumber(model.total, model.spec)}</div>
          </Glass>
        </div>
      </div>
    </div>
  );
};
