import React from 'react';
import {Composition, useCurrentFrame} from 'remotion';
import {CANVAS, createTheme} from '../tokens';
import type {Canvas} from '../tokens/types';
import {SceneSequence} from './SceneSequence';
import {sceneSequenceFrames} from './sequence';
import type {SceneDefinition} from './types';
import {KitChartHeadlineCompositions} from './ChartHeadlineDemo';
import {KitDataStoryCompositions} from './DataStoryDemo';

export const SCENE_DEMO_SCENES: readonly SceneDefinition[] = [
  {
    id: 'hook',
    type: 'hook',
    duration: 5,
    eyebrow: 'A practical money story',
    title: 'What if your budget made the next step obvious?',
    body: 'A short, general example of turning a few numbers into a clear decision.',
  },
  {
    id: 'monthly-stat',
    type: 'stat',
    duration: 5,
    label: 'Monthly essentials',
    value: 3250,
    prefix: '$',
    delta: 'A simple baseline to plan around',
  },
  {
    id: 'ranking',
    type: 'ranking',
    duration: 5.5,
    title: 'Where the monthly budget goes',
    highlight: 'home',
    data: [
      {at: 0.6, rows: [
        {id: 'home', label: 'Housing', value: 1800, prefix: '$'},
        {id: 'care', label: 'Family care', value: 620, prefix: '$'},
        {id: 'food', label: 'Food', value: 510, prefix: '$'},
        {id: 'travel', label: 'Transport', value: 320, prefix: '$'},
      ]},
      {at: 3.1, rows: [
        {id: 'home', label: 'Housing', value: 1800, prefix: '$'},
        {id: 'food', label: 'Food', value: 560, prefix: '$'},
        {id: 'care', label: 'Family care', value: 620, prefix: '$'},
        {id: 'travel', label: 'Transport', value: 320, prefix: '$'},
      ]},
    ],
  },
  {
    id: 'comparison',
    type: 'comparison',
    duration: 5.5,
    title: 'A small change adds up',
    left: {label: 'Before', value: 240},
    right: {label: 'After', value: 315},
    prefix: '$',
    suffix: '/mo',
  },
  {
    id: 'shortfall',
    type: 'neededVsEarned',
    duration: 5.5,
    title: 'Keep the goal in view',
    data: {
      needed: {label: 'Monthly target', value: 4200},
      earned: {label: 'Current plan', value: 3650},
      prefix: '$',
      shortfallLabel: '$550 to go',
    },
  },
  {
    id: 'choreo-stat',
    type: 'stat',
    duration: 3.5,
    choreo: true,
    label: 'Choreographed stat',
    value: 1280,
    prefix: '$',
    delta: 'Label, number and note enter in a stack',
  },
  {
    id: 'choreo-ranking',
    type: 'ranking',
    duration: 4,
    choreo: true,
    title: 'Choreographed ranking',
    data: [
      {at: 0.6, rows: [
        {id: 'a', label: 'Alpha', value: 900, prefix: '$'},
        {id: 'b', label: 'Beta', value: 600, prefix: '$'},
        {id: 'c', label: 'Gamma', value: 300, prefix: '$'},
      ]},
    ],
  },
  {
    id: 'device-lock',
    type: 'device',
    duration: 5,
    eyebrow: 'On your lock screen',
    title: 'The nudge arrives before the bill does',
    body: 'A calm alert turns a surprise into a plan.',
    notifications: [
      {app: 'Budget', title: 'Rent is due Friday', body: '$2,000 from checking', when: 'now'},
      {app: 'Budget', title: 'Groceries on track', body: '$510 of $560 used', when: '2m'},
    ],
  },
  {
    id: 'end-card',
    type: 'endCard',
    duration: 6,
    title: 'Make the next decision with confidence.',
    subtitle: 'A clear plan starts with the numbers that matter.',
    actionLabel: 'Your next step',
  },
];

export const SCENE_DEMO_DURATION_IN_FRAMES = sceneSequenceFrames(SCENE_DEMO_SCENES, CANVAS.landscape30.fps);

const SceneDemoFrame: React.FC<{canvas: Canvas}> = ({canvas}) => {
  const frame = useCurrentFrame();
  const theme = createTheme({canvas});
  return <SceneSequence frame={frame} theme={theme} scenes={SCENE_DEMO_SCENES} atmosphere="deep-ocean" finish="light" />;
};

/** Object-centric subset (device/phone/lock-screen/card scenes) used by the depth demos below. */
const SCENE_DEPTH_SCENES: readonly SceneDefinition[] = SCENE_DEMO_SCENES.filter((s) => s.type === 'device' || s.type === 'stat' || s.type === 'endCard');
const SCENE_DEPTH_DURATION_IN_FRAMES = sceneSequenceFrames(SCENE_DEPTH_SCENES, CANVAS.landscape30.fps);

const SceneDepthFrame: React.FC<{canvas: Canvas; depth: 'off' | 'subtle' | 'full'}> = ({canvas, depth}) => {
  const frame = useCurrentFrame();
  const theme = createTheme({canvas});
  return <SceneSequence frame={frame} theme={theme} scenes={SCENE_DEPTH_SCENES} atmosphere="deep-ocean" finish="light" depth={depth} />;
};

export const KitSceneCompositions: React.FC = () => (
  <>
  <Composition
    id="Kit-Scenes-Demo"
    component={SceneDemoFrame}
    defaultProps={{canvas: CANVAS.landscape30}}
    durationInFrames={SCENE_DEMO_DURATION_IN_FRAMES}
    width={CANVAS.landscape30.width}
    height={CANVAS.landscape30.height}
    fps={CANVAS.landscape30.fps}
  />
  <Composition
    id="Kit-Scene-Depth-Off"
    component={SceneDepthFrame}
    defaultProps={{canvas: CANVAS.landscape30, depth: 'off'}}
    durationInFrames={SCENE_DEPTH_DURATION_IN_FRAMES}
    width={CANVAS.landscape30.width}
    height={CANVAS.landscape30.height}
    fps={CANVAS.landscape30.fps}
  />
  <Composition
    id="Kit-Scene-Depth-Subtle"
    component={SceneDepthFrame}
    defaultProps={{canvas: CANVAS.landscape30, depth: 'subtle'}}
    durationInFrames={SCENE_DEPTH_DURATION_IN_FRAMES}
    width={CANVAS.landscape30.width}
    height={CANVAS.landscape30.height}
    fps={CANVAS.landscape30.fps}
  />
  <Composition
    id="Kit-Scene-Depth-Full"
    component={SceneDepthFrame}
    defaultProps={{canvas: CANVAS.landscape30, depth: 'full'}}
    durationInFrames={SCENE_DEPTH_DURATION_IN_FRAMES}
    width={CANVAS.landscape30.width}
    height={CANVAS.landscape30.height}
    fps={CANVAS.landscape30.fps}
  />
  <KitChartHeadlineCompositions />
  <KitDataStoryCompositions />
  </>
);
