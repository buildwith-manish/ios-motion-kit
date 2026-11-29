/** Topic-agnostic data-story scenes. Everything shown comes from the scene data. */
import React from 'react';
import {StackedBar} from '../charts/StackedBar';
import {StartEndWaterfall} from '../charts/Waterfall';
import {LongRanking} from '../dataviz/LongRanking';
import {Glass} from '../glass';
import {enterStack, type ChoreoItem} from '../motion';
import {radius, safeRect, space, unit} from '../tokens';
import type {Theme} from '../tokens';
import {choreoStyle, SceneLayout, SectionTitleContent, type SceneTemplateProps} from './templates';
import type {BreakdownSceneData, LongRankingSceneData, WaterfallSceneData} from './types';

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
