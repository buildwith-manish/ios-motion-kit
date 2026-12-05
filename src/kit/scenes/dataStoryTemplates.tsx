/** Topic-agnostic data-story scenes. Everything shown comes from the scene data. */
import React from 'react';
import {RankChange} from '../charts/RankChange';
import {StepChart} from '../charts/StepChart';
import {StackedBar} from '../charts/StackedBar';
import {StartEndWaterfall} from '../charts/Waterfall';
import {Delta} from '../dataviz/Delta';
import {toneColor} from '../dataviz/common';
import {LongRanking} from '../dataviz/LongRanking';
import {resolveVerdict} from '../dataviz/verdict';
import {NumberText} from '../text';
import {consistentFormat} from '../text/consistentFormat';
import {formatNumber, MINUS} from '../text/format';
import {Glass} from '../glass';
import {Impact, emphasize, enterStack, handoff, impactIsEnabled, iosSpring, SPRING, type ChoreoItem} from '../motion';
import {Icon} from '../icons';
import {radius, safeRect, space, textStyle, unit} from '../tokens';
import {rgba} from '../tokens/color';
import {ListGroup, Pill} from '../ui';
import type {Theme} from '../tokens';
import {choreoStyle, SceneLayout, SectionTitleContent, type SceneTemplateProps} from './templates';
import {adjustmentIdle, fillWorth, hasValueShiftExtras, idleShift, shiftTone, shiftValues, valueShiftSubtitle, valueShiftTimeline, VALUE_SHIFT_IDLE} from './valueShift';
import {VersusRowsScene} from './versusRows';
import {moneySceneOf} from './money';
import {MoneyScene} from './moneyScene';
import type {BreakdownSceneData, LongRankingSceneData, MethodSceneData, MoneyBreakdownSceneData, RankChangeSceneData, RecapSceneData, StepChartSceneData, ValueChangeSceneData, VersusSceneData, VersusSide, WaterfallSceneData} from './types';

type SceneProps<T> = SceneTemplateProps & {scene: T};

/** Inner width of a full-width hero card in canvas px. */
const innerWidth = (theme: Theme): number => safeRect(theme, 'title').width - 2 * space(theme, 6);

/** Title (secondary) above one hero glass card; `choreo` staggers the two. `subtitle` and `titleExtra` sit in the same secondary block as the title. */
const StoryFrame: React.FC<SceneTemplateProps & {title: string; subtitle?: string; titleExtra?: React.ReactNode; choreo?: boolean; children: React.ReactNode}> = ({frame, start, theme, title, subtitle, titleExtra, choreo, children}) => {
  const time = frame / theme.canvas.fps;
  const c: ChoreoItem[] = choreo ? enterStack(2, {start: start + 0.05, stagger: 0.15}) : [];
  return (
    <SceneLayout frame={frame} start={start} theme={theme} align="start">
      <div data-kit-role="secondary" style={choreoStyle(c[0], time)}>
        <SectionTitleContent theme={theme} title={title} body={subtitle} align="start" />
        {titleExtra}
      </div>
      <div style={choreoStyle(c[1], time)}>
        <Glass tier="card" theme={theme} kitRole="hero" style={{boxSizing: 'border-box', width: '100%', padding: space(theme, 6), borderRadius: radius(theme, 'xxl')}}>
          {children}
        </Glass>
      </div>
    </SceneLayout>
  );
};

export const WaterfallScene: React.FC<SceneProps<WaterfallSceneData>> = ({frame, start, theme, scene}) => {
  const money = moneySceneOf(scene);
  if (money) return <MoneyScene frame={frame} start={start} theme={theme} scene={money} />;
  return (
  <StoryFrame frame={frame} start={start} theme={theme} title={scene.title} choreo={scene.choreo}>
    <StartEndWaterfall frame={frame} start={start + 0.45} theme={theme} startValue={scene.startValue} steps={scene.steps} end={scene.end} format={scene.format} highlight={scene.highlight} width={innerWidth(theme)} height={Math.min(560 * unit(theme), safeRect(theme, 'title').height * 0.55)} />
  </StoryFrame>
  );
};

export const LongRankingScene: React.FC<SceneProps<LongRankingSceneData>> = ({frame, start, theme, scene}) => (
  <StoryFrame frame={frame} start={start} theme={theme} title={scene.title} choreo={scene.choreo}>
    <LongRanking frame={frame} start={start + 0.45} theme={theme} rows={scene.rows} highlight={scene.highlight} format={scene.format} width={innerWidth(theme)} visible={theme.canvas.height > theme.canvas.width ? 8 : 6} />
  </StoryFrame>
);

export const BreakdownScene: React.FC<SceneProps<BreakdownSceneData | MoneyBreakdownSceneData>> = ({frame, start, theme, scene}) => {
  const money = moneySceneOf(scene);
  if (money) return <MoneyScene frame={frame} start={start} theme={theme} scene={money} />;
  const old = scene as BreakdownSceneData;
  return (
    <StoryFrame frame={frame} start={start} theme={theme} title={old.title} choreo={old.choreo}>
      <StackedBar frame={frame} start={start + 0.45} theme={theme} parts={old.parts} labelMode={old.labelMode} format={old.format} highlight={old.highlight} width={innerWidth(theme)} />
    </StoryFrame>
  );
};

export const ValueChangeScene: React.FC<SceneProps<ValueChangeSceneData>> = ({frame, start, theme, motionTier, scene}) => {
  const u = unit(theme);
  const time = frame / theme.canvas.fps;
  const portrait = theme.canvas.height > theme.canvas.width;
  const tl = valueShiftTimeline(scene, start);
  const rich = hasValueShiftExtras(scene);
  const springIn = (at: number): number => Math.max(0, Math.min(1, iosSpring(time - at, SPRING.SNAPPY)));
  const spec = consistentFormat(shiftValues(scene), scene.format ?? 'int');
  /** Idle loop: only on scenes that use the optional fields, each element on its own period and phase. */
  const idle = (cfg: readonly [number, number]): number => (rich ? idleShift(time, tl.landed, cfg[0], cfg[1]) : 0);
  const labelP = rich ? springIn(start + 0.5) : 1;
  const numberP = rich ? springIn(start + 0.6) : 1;
  const pulse = emphasize(tl.landed).progress(time);
  const chip = enterStack(1, {start: tl.landed + 0.15})[0];
  const drop = Math.max(0, Math.min(1, chip.progress(time)));
  const mode = scene.from === 0 ? 'absolute' : scene.deltaMode ?? 'percent';
  const adjustments = scene.adjustments ?? [];
  const subtitle = valueShiftSubtitle(scene);
  const showPin = !!scene.place && scene.pin !== false;
  const pin = springIn(tl.pin);
  const worth = scene.worth ? fillWorth(scene.worth, scene.from, scene.to, spec) : undefined;
  const worthP = springIn(tl.worth);
  const number = <NumberText frame={frame} start={tl.rollAt} duration={tl.rollFor} theme={theme} from={scene.from} to={scene.to} format={spec} fontSize={150 * u} />;
  const heroNumber = scene.impactAt === undefined || !impactIsEnabled(true, motionTier)
    ? number
    : <Impact frame={frame} fps={theme.canvas.fps} at={start + scene.impactAt} motionTier={motionTier}>{number}</Impact>;
  const pinChip = showPin ? (
    <div style={{display: 'inline-flex', marginTop: space(theme, 4), opacity: pin, transform: `translateY(${(1 - pin) * 18 * u + idle(VALUE_SHIFT_IDLE.pin) * 2.5 * u}px)`}}>
      <Glass tier="chip" theme={theme} style={{display: 'inline-flex', alignItems: 'center', gap: space(theme, 2), padding: `${space(theme, 2)}px ${space(theme, 4)}px`, borderRadius: radius(theme, 'pill')}}>
        <Icon name="map-pin" size={30 * u} tone="accent" theme={theme} />
        <span style={textStyle(theme, 'body', {weight: 'bold'})}>{scene.place}</span>
      </Glass>
    </div>
  ) : undefined;
  const rows = adjustments.length ? (
    <div data-kit-role="secondary" style={{display: 'flex', flexDirection: 'column', gap: space(theme, 3), width: portrait ? '100%' : 560 * u, flex: 'none'}}>
      {adjustments.map((a, i) => {
        const p = springIn(tl.adjustments[i]);
        const color = toneColor(theme, shiftTone(a.amount, scene.invert));
        const sign = a.amount === 0 ? '' : a.amount > 0 ? '+' : MINUS;
        return (
          <div key={`${i}-${a.label}`} style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: space(theme, 4), padding: `${space(theme, 3)}px ${space(theme, 4)}px`, borderRadius: radius(theme, 'xl'), background: rgba(theme.colors.text.primary, 0.06), opacity: p, transform: `translateY(${(1 - p) * 24 * u + idle(adjustmentIdle(i)) * 3 * u}px)`}}>
            <span style={textStyle(theme, 'body', {color: 'secondary', weight: 'bold'})}>{a.label}</span>
            <span style={{...textStyle(theme, 'body', {color, weight: 'bold', tabular: true}), padding: `${space(theme, 1)}px ${space(theme, 4)}px`, borderRadius: radius(theme, 'pill'), background: rgba(color, 0.18), whiteSpace: 'nowrap'}}>{sign}{formatNumber(Math.abs(a.amount), spec)}</span>
          </div>
        );
      })}
    </div>
  ) : undefined;
  return (
    <StoryFrame frame={frame} start={start} theme={theme} title={scene.title} subtitle={subtitle} titleExtra={pinChip} choreo={scene.choreo ?? rich}>
      <div style={{display: 'flex', flexDirection: portrait || !rows ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', gap: space(theme, 10), padding: `${space(theme, 6)}px 0`}}>
        <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: space(theme, 6), minWidth: 0}}>
          <div style={{...textStyle(theme, 'body', {color: 'secondary', weight: 'bold'}), opacity: labelP, transform: `translateY(${(1 - labelP) * 18 * u}px)`}}><span style={{fontSize: Math.max(36, 36 * u)}}>{scene.label}</span></div>
          <div style={{opacity: numberP, transform: `scale(${(0.94 + 0.06 * numberP) * (1 + 0.06 * pulse + 0.006 * idle(VALUE_SHIFT_IDLE.number))})`}}>
            {heroNumber}
          </div>
          <div style={{opacity: drop, transform: `translateY(${(drop - 1) * 32 * u + idle(VALUE_SHIFT_IDLE.chip) * 3 * u}px)`}}>
            <Delta frame={frame} start={chip.start} theme={theme} scale={1.25} showSign data={{from: scene.from, to: scene.to, mode, invert: scene.invert, ...(mode === 'absolute' ? {format: consistentFormat([scene.to - scene.from], scene.format ?? 'int')} : {})}} />
          </div>
          {worth && <div style={{...textStyle(theme, 'body', {color: 'secondary'}), textAlign: 'center', maxWidth: 900 * u, lineHeight: 1.4, opacity: worthP, transform: `translateY(${(1 - worthP) * 18 * u + idle(VALUE_SHIFT_IDLE.worth) * 2 * u}px)`}}>{worth}</div>}
        </div>
        {rows}
      </div>
    </StoryFrame>
  );
};

export const VersusScene: React.FC<SceneProps<VersusSceneData>> = ({frame, start, theme, scene}) => {
  if (scene.rows) return <VersusRowsScene frame={frame} start={start} theme={theme} scene={scene} />;
  const u = unit(theme);
  const time = frame / theme.canvas.fps;
  const portrait = theme.canvas.height > theme.canvas.width;
  const font = Math.max(36, 36 * u);
  const verdict = resolveVerdict(scene.a.value as number, scene.b.value as number, scene.better);
  const spec = consistentFormat([scene.a.value as number, scene.b.value as number, ...(verdict.margin ? [verdict.margin] : [])], scene.format ?? 'int');
  const rollAt = start + 0.7;
  const [out, incoming] = handoff(rollAt + 1.1, rollAt + 1.35);
  const decided = Math.max(0, Math.min(1, out.progress(time)));
  const pill = Math.max(0, Math.min(1, incoming.progress(time)));
  const c: ChoreoItem[] = scene.choreo ? enterStack(3, {start: start + 0.05, stagger: 0.15}) : [];
  const card = (side: VersusSide, key: 'a' | 'b', item: ChoreoItem | undefined) => {
    const wins = verdict.winner === key;
    const loses = verdict.winner !== 'tie' && !wins;
    return (
      <div style={{flex: '1 1 0', alignSelf: 'stretch', display: 'flex', ...choreoStyle(item, time)}}>
        <Glass tier="card" theme={theme} kitRole={wins || (verdict.winner === 'tie' && key === 'a') ? 'hero' : 'secondary'} style={{flex: 1, minWidth: 0, boxSizing: 'border-box', padding: space(theme, 6), borderRadius: radius(theme, 'xl'), textAlign: 'center', opacity: loses ? 1 - 0.35 * decided : 1, boxShadow: wins ? `inset 0 0 0 ${3 * u}px ${rgba(theme.colors.accent, decided)}` : undefined}}>
          <div style={{...textStyle(theme, 'body', {color: 'secondary', weight: 'bold'}), fontSize: font}}>{side.label}</div>
          <NumberText frame={frame} start={rollAt} duration={0.9} theme={theme} to={side.value as number} format={spec} fontSize={80 * u} />
          {side.lines?.map((line) => <div key={line} style={{...textStyle(theme, 'body', {color: 'secondary'}), fontSize: font}}>{line}</div>)}
        </Glass>
      </div>
    );
  };
  const winner = verdict.winner === 'tie' ? undefined : scene[verdict.winner];
  const text = winner ? `${winner.label} ${scene.winsBy ?? 'wins by'} ${formatNumber(verdict.margin, spec)}` : scene.tieText ?? 'It is a tie';
  return (
    <SceneLayout frame={frame} start={start} theme={theme}>
      <div data-kit-role="secondary" style={choreoStyle(c[0], time)}>
        <SectionTitleContent theme={theme} title={scene.title} />
      </div>
      <div style={{display: 'flex', flexDirection: portrait ? 'column' : 'row', width: '100%', gap: space(theme, 5), alignItems: 'center'}}>
        {card(scene.a, 'a', c[1])}
        <div style={{flex: 'none', opacity: pill, transform: `scale(${0.9 + 0.1 * pill})`, order: 0}}>
          <Pill frame={frame} start={incoming.start} theme={theme} compactWidth={portrait ? 800 : 440} label={<span style={{display: 'block', fontSize: font, whiteSpace: 'normal', textAlign: 'center'}}>{text}</span>} />
        </div>
        {card(scene.b, 'b', c[2])}
      </div>
    </SceneLayout>
  );
};

const plotHeight = (theme: Theme): number => Math.min(560 * unit(theme), safeRect(theme, 'title').height * 0.55);

export const RankChangeScene: React.FC<SceneProps<RankChangeSceneData>> = ({frame, start, theme, scene}) => (
  <StoryFrame frame={frame} start={start} theme={theme} title={scene.title} choreo={scene.choreo}>
    <RankChange frame={frame} start={start + 0.5} theme={theme} items={scene.items} stages={scene.stages} highlight={scene.highlight} width={innerWidth(theme)} height={plotHeight(theme)} />
  </StoryFrame>
);

export const StepChartScene: React.FC<SceneProps<StepChartSceneData>> = ({frame, start, theme, scene}) => (
  <StoryFrame frame={frame} start={start} theme={theme} title={scene.title} choreo={scene.choreo}>
    <StepChart frame={frame} start={start + 0.5} theme={theme} tiers={scene.tiers} xMax={scene.xMax} xFormat={scene.xFormat} format={scene.format} width={innerWidth(theme)} height={plotHeight(theme)} />
  </StoryFrame>
);

/** Top-N table as one glass list: the hero of a Shorts ending. */
export const RecapScene: React.FC<SceneProps<RecapSceneData>> = ({frame, start, theme, scene}) => {
  const time = frame / theme.canvas.fps;
  const portrait = theme.canvas.height > theme.canvas.width;
  const rows = scene.rows.slice(0, Math.max(1, Math.min(portrait ? 8 : 6, scene.top ?? 8)));
  const spec = consistentFormat(rows.map((r) => r.value), scene.format ?? 'int');
  const c: ChoreoItem[] = scene.choreo ? enterStack(1, {start: start + 0.05}) : [];
  return (
    <SceneLayout frame={frame} start={start} theme={theme} align="start">
      <div data-kit-role="secondary" style={choreoStyle(c[0], time)}>
        <SectionTitleContent theme={theme} title={scene.title} align="start" />
      </div>
      <div data-kit-role="hero">
        <ListGroup frame={frame} start={start + 0.3} theme={theme} rowStagger={0.1} fontSize={Math.max(36, 36 * unit(theme))} rows={rows.map((r, i) => ({id: r.id, label: `${(scene.startRank ?? 1) + i}.  ${r.label}`, value: formatNumber(r.value, spec)}))} />
      </div>
    </SceneLayout>
  );
};

/** Methodology / source card, styled like DisclaimerCard. */
export const MethodScene: React.FC<SceneProps<MethodSceneData>> = ({frame, start, theme, scene}) => {
  const u = unit(theme);
  const time = frame / theme.canvas.fps;
  const [card] = enterStack(1, {start: start + 0.1});
  const font = Math.max(36, 36 * u);
  const small = {...textStyle(theme, 'caption', {color: 'secondary'}), fontSize: Math.max(28, 28 * u)};
  return (
    <SceneLayout frame={frame} start={start} theme={theme}>
      <div style={{width: '100%', display: 'flex', justifyContent: 'center', ...choreoStyle(card, time)}}>
        <Glass tier="card" theme={theme} kitRole="hero" style={{maxWidth: '100%', width: 1200 * u, boxSizing: 'border-box', padding: space(theme, 8), borderRadius: radius(theme, 'xl')}}>
          <div style={{...small, fontWeight: theme.weights.bold, letterSpacing: 4 * u, textTransform: 'uppercase', marginBottom: space(theme, 4)}}>{scene.title}</div>
          {scene.bullets.map((b) => (
            <div key={b} style={{...textStyle(theme, 'body', {weight: 'bold'}), fontSize: font, lineHeight: 1.25, display: 'flex', gap: space(theme, 3), marginBottom: space(theme, 3)}}>
              <span style={{color: theme.colors.accent}}>•</span>
              <span>{b}</span>
            </div>
          ))}
          {(scene.source || scene.asOf) && (
            <div data-kit-role="footer" style={{...small, marginTop: space(theme, 5)}}>{[scene.source && `Source: ${scene.source}`, scene.asOf].filter(Boolean).join(' · ')}</div>
          )}
        </Glass>
      </div>
    </SceneLayout>
  );
};
