/** Topic-agnostic data-story scenes. Everything shown comes from the scene data. */
import React from 'react';
import {StackedBar} from '../charts/StackedBar';
import {StartEndWaterfall} from '../charts/Waterfall';
import {Delta} from '../dataviz/Delta';
import {LongRanking} from '../dataviz/LongRanking';
import {resolveVerdict} from '../dataviz/verdict';
import {NumberText} from '../text';
import {consistentFormat} from '../text/consistentFormat';
import {formatNumber} from '../text/format';
import {Glass} from '../glass';
import {emphasize, enterStack, handoff, type ChoreoItem} from '../motion';
import {radius, safeRect, space, textStyle, unit} from '../tokens';
import {rgba} from '../tokens/color';
import {Pill} from '../ui';
import type {Theme} from '../tokens';
import {choreoStyle, SceneLayout, SectionTitleContent, type SceneTemplateProps} from './templates';
import type {BreakdownSceneData, LongRankingSceneData, ValueChangeSceneData, VersusSceneData, VersusSide, WaterfallSceneData} from './types';

type SceneProps<T> = SceneTemplateProps & {scene: T};

/** Inner width of a full-width hero card in canvas px. */
const innerWidth = (theme: Theme): number => safeRect(theme, 'title').width - 2 * space(theme, 6);

/** Title (secondary) above one hero glass card; `choreo` staggers the two. */
const StoryFrame: React.FC<SceneTemplateProps & {title: string; choreo?: boolean; children: React.ReactNode}> = ({frame, start, theme, title, choreo, children}) => {
  const time = frame / theme.canvas.fps;
  const c: ChoreoItem[] = choreo ? enterStack(2, {start: start + 0.05, stagger: 0.15}) : [];
  return (
    <SceneLayout frame={frame} start={start} theme={theme} align="start">
      <div data-kit-role="secondary" style={choreoStyle(c[0], time)}>
        <SectionTitleContent theme={theme} title={title} align="start" />
      </div>
      <div style={choreoStyle(c[1], time)}>
        <Glass tier="card" theme={theme} kitRole="hero" style={{boxSizing: 'border-box', width: '100%', padding: space(theme, 6), borderRadius: radius(theme, 'xxl')}}>
          {children}
        </Glass>
      </div>
    </SceneLayout>
  );
};

export const WaterfallScene: React.FC<SceneProps<WaterfallSceneData>> = ({frame, start, theme, scene}) => (
  <StoryFrame frame={frame} start={start} theme={theme} title={scene.title} choreo={scene.choreo}>
    <StartEndWaterfall frame={frame} start={start + 0.45} theme={theme} startValue={scene.startValue} steps={scene.steps} end={scene.end} format={scene.format} highlight={scene.highlight} width={innerWidth(theme)} height={Math.min(560 * unit(theme), safeRect(theme, 'title').height * 0.55)} />
  </StoryFrame>
);

export const LongRankingScene: React.FC<SceneProps<LongRankingSceneData>> = ({frame, start, theme, scene}) => (
  <StoryFrame frame={frame} start={start} theme={theme} title={scene.title} choreo={scene.choreo}>
    <LongRanking frame={frame} start={start + 0.45} theme={theme} rows={scene.rows} highlight={scene.highlight} format={scene.format} width={innerWidth(theme)} visible={theme.canvas.height > theme.canvas.width ? 8 : 6} />
  </StoryFrame>
);

export const BreakdownScene: React.FC<SceneProps<BreakdownSceneData>> = ({frame, start, theme, scene}) => (
  <StoryFrame frame={frame} start={start} theme={theme} title={scene.title} choreo={scene.choreo}>
    <StackedBar frame={frame} start={start + 0.45} theme={theme} parts={scene.parts} labelMode={scene.labelMode} format={scene.format} highlight={scene.highlight} width={innerWidth(theme)} />
  </StoryFrame>
);

export const ValueChangeScene: React.FC<SceneProps<ValueChangeSceneData>> = ({frame, start, theme, scene}) => {
  const u = unit(theme);
  const time = frame / theme.canvas.fps;
  const rollAt = start + 0.8;
  const rollFor = 1.4;
  const landed = rollAt + rollFor;
  const spec = consistentFormat([scene.from, scene.to], scene.format ?? 'int');
  const pulse = emphasize(landed).progress(time);
  const chip = enterStack(1, {start: landed + 0.15})[0];
  const drop = Math.max(0, Math.min(1, chip.progress(time)));
  const mode = scene.from === 0 ? 'absolute' : scene.deltaMode ?? 'percent';
  return (
    <StoryFrame frame={frame} start={start} theme={theme} title={scene.title} choreo={scene.choreo}>
      <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: space(theme, 6), padding: `${space(theme, 6)}px 0`}}>
        <div style={textStyle(theme, 'body', {color: 'secondary', weight: 'bold'})}><span style={{fontSize: Math.max(36, 36 * u)}}>{scene.label}</span></div>
        <div style={{transform: `scale(${1 + 0.06 * pulse})`}}>
          <NumberText frame={frame} start={rollAt} duration={rollFor} theme={theme} from={scene.from} to={scene.to} format={spec} fontSize={150 * u} />
        </div>
        <div style={{opacity: drop, transform: `translateY(${(drop - 1) * 32 * u}px)`}}>
          <Delta frame={frame} start={chip.start} theme={theme} scale={1.25} showSign data={{from: scene.from, to: scene.to, mode, invert: scene.invert, ...(mode === 'absolute' ? {format: consistentFormat([scene.to - scene.from], scene.format ?? 'int')} : {})}} />
        </div>
      </div>
    </StoryFrame>
  );
};

export const VersusScene: React.FC<SceneProps<VersusSceneData>> = ({frame, start, theme, scene}) => {
  const u = unit(theme);
  const time = frame / theme.canvas.fps;
  const portrait = theme.canvas.height > theme.canvas.width;
  const font = Math.max(36, 36 * u);
  const verdict = resolveVerdict(scene.a.value, scene.b.value, scene.better);
  const spec = consistentFormat([scene.a.value, scene.b.value, ...(verdict.margin ? [verdict.margin] : [])], scene.format ?? 'int');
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
          <NumberText frame={frame} start={rollAt} duration={0.9} theme={theme} to={side.value} format={spec} fontSize={80 * u} />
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
