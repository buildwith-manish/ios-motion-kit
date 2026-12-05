import React from 'react';
import {Atmosphere} from '../background';
import {CameraRig, DepthLayer, DepthLayers, depthTransform, type DepthIdle, type DepthTransform} from '../camera';
import {Finish} from '../finish';
import {TransitionScene, defaultTierFor, defaultTransitionFor, type MotionTier} from '../transitions';
import {styleOf} from '../styles';
import {CameraMoveLayer} from './CameraMoveLayer';
import {ThemeProvider} from '../tokens/ThemeProvider';
import {elevationFilter, lookedElevation, unit} from '../tokens';
import type {ElevationKey, Theme} from '../tokens';
import {
  Comparison,
  EndCard,
  Hook,
  MapHero,
  NeededVsEarned,
  Ranking,
  StatCard,
  Takeaway,
} from './templates';
import {ChoroplethScene, FlyToCityScene, RegionHighlightScene, StateMapScene, TileGridScene} from './mapTemplates';
import {ChartHeadlineScene} from './chartTemplates';
import {DeviceScene} from './deviceTemplate';
import {IntroScene} from './introTemplate';
import {RankRevealScene} from './rankRevealScene';
import {BreakdownScene, LongRankingScene, MethodScene, RankChangeScene, RecapScene, StepChartScene, ValueChangeScene, VersusScene, WaterfallScene} from './dataStoryTemplates';
import {BudgetBarScene} from './budgetBarScene';
import {DotGridScene} from './dotGridScene';
import {ChapterCard} from '../production/ChapterCard';
import {DisclaimerCard} from '../production/DisclaimerCard';
import {layoutSceneSequence} from './sequence';
import {MorphScene} from '../morph/MorphScene';
import {NumberToBar} from '../morph/NumberToBarComponent';
import {renderLaidOutScene, sceneLayoutOf} from '../layouts';
import {morphAt} from '../morph/link';
import {ObjectStage, PhotoLayer, PhotoSourceProvider, contentTheme, plateRegions} from '../photos';
import type {SceneDefinition, SceneDepthLevel, ScenePlacement, SceneSequenceOptions, SceneSequenceRenderOptions} from './types';

/** Idle drift per depth level (off has none). Amplitude px / period seconds / scale at the design size. */
const DEPTH_IDLE: Record<Exclude<SceneDepthLevel, 'off'>, DepthIdle> = {
  subtle: {amplitude: 8, periodSeconds: 28, scale: 0.006},
  full: {amplitude: 16, periodSeconds: 20, scale: 0.012},
};

/** Elevation token applied to the near (content) layer at each depth level. */
const DEPTH_ELEVATION: Record<Exclude<SceneDepthLevel, 'off'>, ElevationKey> = {subtle: 'e2', full: 'e3'};

/** Depth of the near (content) layer vs the far (atmosphere) layer at 0.1; shared by rendering and tests. */
const DEPTH_NEAR = 0.7;
const DEPTH_FAR = 0.1;

/**
 * Pure offset for one scene layer at `level` and `depth` (0 far .. 1 near) at `time` seconds: identity at 'off',
 * otherwise the same idle drift {@link DepthLayers} applies, with no camera pose (scenes only idle-drift here).
 * @example sceneParallaxOffset('subtle', 0.7, 2) // {x, y, scale} near-layer drift at 2s
 */
export const sceneParallaxOffset = (level: SceneDepthLevel, depth: number, time: number): DepthTransform =>
  level === 'off' ? {x: 0, y: 0, scale: 1} : depthTransform(depth, undefined, time, DEPTH_IDLE[level]);

export interface SceneSequenceProps extends SceneSequenceOptions, SceneSequenceRenderOptions {
  frame: number;
  theme: Theme;
  scenes: readonly SceneDefinition[];
  /** Content for linked `morph` ids (opt-in, default none): drawn as one element over the sequence, morphing across linked transitions. */
  morphs?: (id: string) => React.ReactNode;
}

/** Tier of a scene: its own `motionTier`, else the sequence's, else the style pack's personality default (calm packs start calm). */
export const sceneTierOf = (theme: Theme, scene: {motionTier?: MotionTier}, sequenceTier?: MotionTier): MotionTier =>
  scene.motionTier ?? sequenceTier ?? defaultTierFor(styleOf(theme).motion);

/** Scene options given as a name or an options object; false / undefined = off. */
const asOptions = <T extends {name: string}>(v: string | T | false | undefined): T | undefined => (!v ? undefined : typeof v === 'string' ? ({name: v} as T) : v);

/** Opt-in `plate` / `object`: plate and object take the first third of the canvas, the template is laid out in the rest. Scenes without either are untouched. */
const SceneTemplate: React.FC<{frame: number; theme: Theme; placement: ScenePlacement; motionTier: MotionTier}> = ({frame, theme, placement, motionTier}) => {
  const {scene, start} = placement;
  const plate = asOptions(scene.plate);
  // `device` scenes already use `object` for lockScreen / walletCard: unchanged, so they take no photo object.
  const object = scene.type === 'device' ? undefined : asOptions(scene.object);
  if (!plate && !object) return <SceneTemplateBody frame={frame} theme={theme} placement={placement} motionTier={motionTier} />;
  const inner = contentTheme(theme);
  const {content} = plateRegions(theme.canvas);
  return (
    <>
      {plate && <PhotoLayer frame={frame} start={start} theme={theme} {...plate} />}
      <div style={{position: 'absolute', left: content.left, top: content.top, width: content.width, height: content.height, overflow: 'hidden'}}>
        <ThemeProvider theme={inner}><SceneTemplateBody frame={frame} theme={inner} placement={placement} motionTier={motionTier} /></ThemeProvider>
      </div>
      {object && <ObjectStage frame={frame} start={start} theme={theme} {...object} />}
    </>
  );
};

const SceneTemplateBody: React.FC<{frame: number; theme: Theme; placement: ScenePlacement; motionTier: MotionTier}> = ({frame, theme, placement, motionTier}) => {
  const {scene, start} = placement;
  const layout = sceneLayoutOf(scene, theme);
  if (layout !== 'default') {
    const laidOut = renderLaidOutScene(theme, frame, start, scene, layout, motionTier);
    if (laidOut) return <>{laidOut}</>;
  }
  switch (scene.type) {
    case 'hook':
      return <Hook frame={frame} start={start} theme={theme} motionTier={motionTier} title={scene.title} eyebrow={scene.eyebrow} body={scene.body} impactAt={scene.impactAt} />;
    case 'stat':
      return <StatCard frame={frame} start={start} theme={theme} motionTier={motionTier} label={scene.label} value={scene.value} from={scene.from} format={scene.format} prefix={scene.prefix} suffix={scene.suffix} decimals={scene.decimals} delta={scene.delta} choreo={scene.choreo} stack={scene.stack} stackOptions={scene.stackOptions} impactAt={scene.impactAt} />;
    case 'ranking':
      if (scene.items) return <RankRevealScene frame={frame} start={start} theme={theme} scene={scene} />;
      return <Ranking frame={frame} start={start} theme={theme} title={scene.title} data={scene.data ?? []} highlight={scene.highlight} choreo={scene.choreo} />;
    case 'comparison':
      return <Comparison frame={frame} start={start} theme={theme} title={scene.title} left={scene.left} right={scene.right} format={scene.format} prefix={scene.prefix} suffix={scene.suffix} decimals={scene.decimals} />;
    case 'waterfall':
      return <WaterfallScene frame={frame} start={start} theme={theme} scene={scene} />;
    case 'longRanking':
      return <LongRankingScene frame={frame} start={start} theme={theme} scene={scene} />;
    case 'breakdown':
      return <BreakdownScene frame={frame} start={start} theme={theme} scene={scene} />;
    case 'budgetBar':
      return <BudgetBarScene frame={frame} start={start} theme={theme} scene={scene} />;
    case 'dotGrid':
      return <DotGridScene frame={frame} start={start} theme={theme} scene={scene} />;
    case 'valueChange':
      return <ValueChangeScene frame={frame} start={start} theme={theme} motionTier={motionTier} scene={scene} />;
    case 'versus':
      return <VersusScene frame={frame} start={start} theme={theme} scene={scene} />;
    case 'rankChange':
      return <RankChangeScene frame={frame} start={start} theme={theme} scene={scene} />;
    case 'stepChart':
      return <StepChartScene frame={frame} start={start} theme={theme} scene={scene} />;
    case 'recap':
      return <RecapScene frame={frame} start={start} theme={theme} scene={scene} />;
    case 'method':
      return <MethodScene frame={frame} start={start} theme={theme} scene={scene} />;
    case 'neededVsEarned':
      return <NeededVsEarned frame={frame} start={start} theme={theme} title={scene.title} data={scene.data} />;
    case 'takeaway':
      return <Takeaway frame={frame} start={start} theme={theme} title={scene.title} eyebrow={scene.eyebrow} body={scene.body} />;
    case 'endCard':
      return <EndCard frame={frame} start={start} theme={theme} title={scene.title} subtitle={scene.subtitle} actionLabel={scene.actionLabel} platform={scene.platform} videoTitle={scene.videoTitle} handle={scene.handle} linkText={scene.linkText} bioLines={scene.bioLines} />;
    case 'chapter':
      return <ChapterCard frame={frame} start={start} theme={theme} chapters={scene.chapters} current={scene.current} duration={scene.duration} kicker={scene.kicker} />;
    case 'disclaimer':
      return <DisclaimerCard frame={frame} start={start} theme={theme} text={scene.text} title={scene.title} duration={scene.duration} />;
    case 'mapHero':
      return <MapHero frame={frame} start={start} theme={theme} title={scene.title} subtitle={scene.subtitle} origin={scene.origin} destination={scene.destination} />;
    case 'choropleth':
      return <ChoroplethScene frame={frame} start={start} theme={theme} scene={scene} />;
    case 'regionHighlight':
      return <RegionHighlightScene frame={frame} start={start} theme={theme} scene={scene} />;
    case 'stateMap':
      return <StateMapScene frame={frame} start={start} theme={theme} scene={scene} />;
    case 'tileGrid':
      return <TileGridScene frame={frame} start={start} theme={theme} scene={scene} />;
    case 'flyToCity':
      return <FlyToCityScene frame={frame} start={start} theme={theme} scene={scene} />;
    case 'chartHeadline':
      return <ChartHeadlineScene frame={frame} start={start} theme={theme} scene={scene} />;
    case 'device':
      return <DeviceScene frame={frame} start={start} theme={theme} scene={scene} />;
    case 'intro':
      return <IntroScene frame={frame} start={start} theme={theme} scene={scene} />;
  }
};

const SceneLayer: React.FC<{
  frame: number;
  theme: Theme;
  placement: ScenePlacement;
  defaultAtmosphere?: SceneSequenceProps['atmosphere'];
  depth?: SceneDepthLevel;
  motionTier?: MotionTier;
}> = ({frame, theme, placement, defaultAtmosphere, depth = 'off', motionTier}) => {
  const preset = placement.scene.atmosphere === undefined ? defaultAtmosphere : placement.scene.atmosphere;
  const tier = sceneTierOf(theme, placement.scene, motionTier);
  const content = <SceneTemplate frame={frame} theme={theme} placement={placement} motionTier={tier} />;

  if (placement.scene.cameraMove) {
    return (
      <CameraMoveLayer frame={frame} theme={theme} move={placement.scene.cameraMove} tier={tier} start={placement.start} end={placement.end} atmosphere={preset}>
        {content}
      </CameraMoveLayer>
    );
  }

  if (depth === 'off') {
    return (
      <div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: theme.colors.background.deep}}>
        {preset ? <Atmosphere frame={frame} preset={preset} quiet theme={theme}>{content}</Atmosphere> : content}
      </div>
    );
  }

  const elevation = lookedElevation(theme, DEPTH_ELEVATION[depth]);
  const nearStyle = elevation ? {filter: elevationFilter(elevation, unit(theme))} : undefined;
  const layers = (camera?: {x: number; y: number; scale: number; rotate: number}) => (
    <DepthLayers frame={frame} theme={theme} camera={camera} idle={DEPTH_IDLE[depth]}>
      {preset && <DepthLayer depth={DEPTH_FAR}><Atmosphere frame={frame} preset={preset} quiet theme={theme} /></DepthLayer>}
      <DepthLayer depth={DEPTH_NEAR} style={nearStyle}>{content}</DepthLayer>
    </DepthLayers>
  );

  return (
    <div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: theme.colors.background.deep}}>
      {depth === 'full' ? (
        <CameraRig frame={frame} theme={theme} keyframes={[{t: placement.start}, {t: placement.end, scale: 1.04, ease: 'ios'}]}>
          {(cam) => layers(cam.state)}
        </CameraRig>
      ) : layers()}
    </div>
  );
};

export const SceneSequence: React.FC<SceneSequenceProps> = ({
  frame,
  theme,
  scenes,
  transitionDuration,
  transitionKind,
  motionTier,
  atmosphere,
  finish,
  kitRender,
  depth = 'off',
  photos,
  morphs,
}) => {
  const personality = styleOf(theme).motion;
  const {placements} = layoutSceneSequence(scenes, {transitionDuration, transitionKind: transitionKind ?? defaultTransitionFor(personality), motionTier: motionTier ?? defaultTierFor(personality)});
  const time = frame / theme.canvas.fps;
  const transitionPlacement = placements.find(({transition}) => transition && time >= transition.start && time < transition.start + transition.duration);
  let content: React.ReactNode;

  if (transitionPlacement?.transition) {
    const index = placements.indexOf(transitionPlacement);
    const incoming = placements[index + 1];
    if (!incoming) throw new Error(`Missing incoming scene after "${transitionPlacement.scene.id}"`);
    const transition = transitionPlacement.transition;
    content = (
      <TransitionScene
        frame={frame}
        theme={theme}
        kind={transition.kind}
        start={transition.start}
        duration={transition.duration}
        response={transition.response}
        curve={transition.curve}
        tier={transition.tier}
        motionBlur={transition.motionBlur}
        outgoing={<SceneLayer frame={frame} theme={theme} placement={transitionPlacement} defaultAtmosphere={atmosphere} depth={depth} motionTier={motionTier} />}
        incoming={<SceneLayer frame={frame} theme={theme} placement={incoming} defaultAtmosphere={atmosphere} depth={depth} motionTier={motionTier} />}
      />
    );
  } else {
    const placement = placements.find(({start, end}) => time >= start && time < end) ?? (time < placements[0].start ? placements[0] : placements[placements.length - 1]);
    content = <SceneLayer frame={frame} theme={theme} placement={placement} defaultAtmosphere={atmosphere} depth={depth} motionTier={motionTier} />;
  }

  const morph = morphs ? morphAt(placements, frame, theme.canvas.fps) : undefined;
  const framed = (
    <div style={{position: 'absolute', inset: 0, width: theme.canvas.width, height: theme.canvas.height, overflow: 'hidden', background: theme.colors.background.deep}}>
      {content}
      {morph && morphs && (
        morph.kind === 'numberToBar'
          ? <NumberToBar frame={frame} start={morph.start} fromRect={morph.fromRect} toRect={morph.toRect} response={morph.duration / 3}>{morphs(morph.id)}</NumberToBar>
          : <MorphScene frame={frame} fps={theme.canvas.fps} from={morph.state.rect} to={morph.state.rect} start={0} duration={1}>{morphs(morph.id)}</MorphScene>
      )}
    </div>
  );
  const finished = finish && finish !== 'off'
    ? <Finish level={finish} finalOnly kitRender={kitRender}>{framed}</Finish>
    : framed;

  return <ThemeProvider theme={theme}>{photos ? <PhotoSourceProvider source={photos}>{finished}</PhotoSourceProvider> : finished}</ThemeProvider>;
};
