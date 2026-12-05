import React from 'react';
import {Glass} from '../glass';
import {ShortfallBars, Ticker} from '../dataviz';
import {Impact, impactIsEnabled} from '../motion';
import {NumberText} from '../text';
import {fitSceneTitle} from '../scenes/templates';
import type {ComparisonSceneData, HookSceneData, NeededVsEarnedSceneData, RankingSceneData, SceneDefinition, StatSceneData, TakeawaySceneData} from '../scenes/types';
import {radius, space, textStyle, unit} from '../tokens';
import type {Theme} from '../tokens';
import type {MotionTier} from '../transitions/types';
import {formatOfCanvas} from './geometry';
import {LayoutFrame} from './LayoutFrame';
import {resolveLayout} from './support';
import type {LayoutGeometry, LayoutName, SlotContent} from './types';

/** The layout a scene actually draws with on this theme's canvas (fallback to `default` is silent here; `checkLayouts` warns). */
export const sceneLayoutOf = (scene: SceneDefinition, theme: Theme): LayoutName => resolveLayout(scene.type, scene.layout, formatOfCanvas(theme.canvas)).layout;

type Concrete = Exclude<LayoutName, 'default'>;

const headline = (theme: Theme, text: string, width: number, align: 'start' | 'center'): React.ReactNode => (
  <div style={{...textStyle(theme, 'title', {weight: 'bold'}), fontSize: fitSceneTitle(text, width, theme.type.title.size * unit(theme) * 1.15, 34 * unit(theme)), lineHeight: 1.06, textAlign: align}}>{text}</div>
);
const eyebrow = (theme: Theme, text: string | undefined): React.ReactNode => text
  ? <div style={{...textStyle(theme, 'caption', {color: 'accent', weight: 'bold'}), letterSpacing: '0.12em', textTransform: 'uppercase'}}>{text}</div>
  : undefined;
const titleText = (theme: Theme, text: string, g: LayoutGeometry): React.ReactNode => (
  <div style={{...textStyle(theme, 'title', {weight: 'bold'}), fontSize: fitSceneTitle(text, g.title.width, theme.type.title.size * unit(theme), 30 * unit(theme)), lineHeight: 1.08}}>{text}</div>
);

const hookLike = (theme: Theme, frame: number, start: number, s: HookSceneData | TakeawaySceneData, motionTier?: MotionTier) => (g: LayoutGeometry): SlotContent => {
  const title = headline(theme, s.title, g.hero.width, g.hero.align);
  const impactAt = 'impactAt' in s ? s.impactAt : undefined;
  const hero = impactAt === undefined || !impactIsEnabled(true, motionTier)
    ? title
    : <Impact frame={frame} fps={theme.canvas.fps} at={start + impactAt} motionTier={motionTier}>{title}</Impact>;
  return {
    title: eyebrow(theme, s.eyebrow),
    hero,
    support: s.body ? <div style={{...textStyle(theme, 'body', {color: 'secondary'}), lineHeight: 1.45}}>{s.body}</div> : undefined,
  };
};

const stat = (theme: Theme, frame: number, start: number, s: StatSceneData, motionTier?: MotionTier) => (): SlotContent => {
  const number = <NumberText frame={frame} start={start + 0.25} duration={0.9} theme={theme} to={s.value} from={s.from} format={s.format} prefix={s.prefix} suffix={s.suffix} decimals={s.decimals} fontSize={104 * unit(theme)} />;
  const hero = s.impactAt === undefined || !impactIsEnabled(true, motionTier)
    ? number
    : <Impact frame={frame} fps={theme.canvas.fps} at={start + s.impactAt} motionTier={motionTier}>{number}</Impact>;
  return {
    title: <div style={textStyle(theme, 'body', {color: 'secondary', weight: 'bold'})}>{s.label}</div>,
    hero,
    support: s.delta ? <div style={textStyle(theme, 'caption', {color: 'accent', weight: 'bold'})}>{s.delta}</div> : undefined,
  };
};

const comparison = (theme: Theme, frame: number, start: number, s: ComparisonSceneData) => (g: LayoutGeometry): SlotContent => {
  const row = g.hero.width >= g.hero.height * 1.1;
  const card = (item: {label: string; value: number}) => (
    <Glass key={item.label} tier="card" theme={theme} style={{flex: '1 1 0', minWidth: 0, minHeight: 0, padding: space(theme, 6), borderRadius: radius(theme, 'xl'), textAlign: 'center'}}>
      <div style={{...textStyle(theme, 'caption', {color: 'secondary', weight: 'bold'}), marginBottom: space(theme, 3)}}>{item.label}</div>
      <NumberText frame={frame} start={start + 0.45} duration={0.9} theme={theme} to={item.value} format={s.format} prefix={s.prefix} suffix={s.suffix} decimals={s.decimals} fontSize={(row ? 66 : 56) * unit(theme)} />
    </Glass>
  );
  return {title: titleText(theme, s.title, g), hero: <div style={{display: 'flex', flexDirection: row ? 'row' : 'column', gap: space(theme, 4), width: '100%', height: '100%', alignItems: 'stretch'}}>{card(s.left)}{card(s.right)}</div>};
};

const ranking = (theme: Theme, frame: number, start: number, s: RankingSceneData) => (g: LayoutGeometry): SlotContent => ({
  title: titleText(theme, s.title, g),
  hero: <Ticker frame={frame} data={(s.data ?? []).map((step) => ({...step, at: step.at + start + 0.45}))} width={g.hero.width / unit(theme)} rowHeight={72} highlight={s.highlight} theme={theme} style={{maxWidth: '100%'}} />,
});

const needed = (theme: Theme, frame: number, start: number, s: NeededVsEarnedSceneData) => (g: LayoutGeometry): SlotContent => ({
  title: titleText(theme, s.title, g),
  hero: <ShortfallBars frame={frame} start={start + 0.4} data={s.data} length={g.hero.width / unit(theme)} theme={theme} style={{maxWidth: '100%'}} />,
});

/**
 * Draws a scene in a non-default layout, or returns null when the scene type has no layout adapter (the caller then
 * draws the normal template). Pure function of `frame`.
 */
export const renderLaidOutScene = (theme: Theme, frame: number, start: number, scene: SceneDefinition, layout: Concrete, motionTier?: MotionTier): React.ReactNode => {
  let content: ((g: LayoutGeometry) => SlotContent) | undefined;
  switch (scene.type) {
    case 'hook': case 'takeaway': content = hookLike(theme, frame, start, scene, motionTier); break;
    case 'stat': content = stat(theme, frame, start, scene, motionTier); break;
    case 'comparison': content = comparison(theme, frame, start, scene); break;
    case 'ranking': if (scene.items) return null; content = ranking(theme, frame, start, scene); break;
    case 'neededVsEarned': content = needed(theme, frame, start, scene); break;
    default: return null;
  }
  return <LayoutFrame theme={theme} layout={layout} content={content} />;
};
