import React from 'react';
import {Composition, useCurrentFrame} from 'remotion';
import {CANVAS, createTheme} from '../tokens';
import type {Canvas} from '../tokens/types';
import {SceneSequence} from './SceneSequence';
import {sceneSequenceFrames} from './sequence';
import type {SceneDefinition} from './types';
import {KitChartHeadlineCompositions} from './ChartHeadlineDemo';
import {KitDataStoryCompositions} from './DataStoryDemo';
import {KitValueShiftCompositions} from './ValueShiftDemo';
import {KitVersusCompositions} from './VersusDemo';
import {KitMoneyCompositions} from './MoneyDemo';
import {KitRankCompositions} from './RankDemo';
import {KitBudgetCompositions} from './BudgetDemo';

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
    id: 'budget-normal',
    type: 'budgetBar',
    duration: 7,
    title: 'Where the monthly budget goes',
    total: 4000,
    totalLabel: 'Monthly budget',
    format: 'usd',
    hero: 'left',
    segments: [
      {id: 'home', label: 'Housing', value: 1500},
      {id: 'food', label: 'Food', value: 800},
      {id: 'travel', label: 'Transport', value: 420},
      {id: 'left', label: 'Left', value: 'remainder'},
    ],
  },
  {
    id: 'budget-tiny',
    type: 'budgetBar',
    duration: 7,
    title: 'A tiny remainder still reads',
    total: 4000,
    totalLabel: 'Monthly budget',
    format: 'usd',
    hero: 'left',
    magnifier: true,
    segments: [
      {id: 'home', label: 'Housing', value: 1750},
      {id: 'food', label: 'Food', value: 980},
      {id: 'travel', label: 'Transport', value: 615},
      {id: 'care', label: 'Family care', value: 590},
      {id: 'left', label: 'Left', value: 'remainder'},
    ],
  },
  {
    id: 'budget-negative',
    type: 'budgetBar',
    duration: 7,
    title: 'When the parts add up to more',
    total: 4000,
    totalLabel: 'Monthly budget',
    format: 'usd',
    hero: 'left',
    segments: [
      {id: 'home', label: 'Housing', value: 1900},
      {id: 'food', label: 'Food', value: 890},
      {id: 'travel', label: 'Transport', value: 640},
      {id: 'care', label: 'Family care', value: 770},
      {id: 'left', label: 'Over budget', value: 'remainder'},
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


/** Neutral sample index per state (deterministic, no real data): the stateMap template knows no topic, unit or source. */
export const STATE_MAP_SAMPLE: Readonly<Record<string, number>> = Object.fromEntries(
  'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ').map((id) => [id, (id.charCodeAt(0) * 31 + id.charCodeAt(1) * 17) % 90 + 10]),
);

export const STATE_MAP_DEMO_SCENES: readonly SceneDefinition[] = [
  {
    id: 'state-map', type: 'stateMap', duration: 8, title: 'Every state at a glance', subtitle: 'Sample index, higher is darker', data: STATE_MAP_SAMPLE, format: 'int',
    legendTitle: 'Sample index', source: 'Sample data', highlight: ['TX', 'CA', 'NY'], highlightAt: 3, reveal: {start: 0.6, spread: 1.4, order: 'rank'}, choreo: true,
  },
  {
    id: 'dot-grid', type: 'dotGrid', duration: 6, title: 'Progress across the grid', rows: 10, cols: 10, lit: 64,
    reveal: 'ripple', hollow: [70, 80, 90], questionIndices: [75, 85], label: 'of 100', format: 'int',
  },
];
const STATE_MAP_FRAMES = sceneSequenceFrames(STATE_MAP_DEMO_SCENES, CANVAS.landscape30.fps);

const StateMapDemoFrame: React.FC<{canvas: Canvas}> = ({canvas}) => {
  const frame = useCurrentFrame();
  const theme = createTheme({canvas});
  return <SceneSequence frame={frame} theme={theme} scenes={STATE_MAP_DEMO_SCENES} atmosphere="deep-ocean" finish="light" />;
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
  <Composition id="Kit-StateMap-Demo" component={StateMapDemoFrame} defaultProps={{canvas: CANVAS.landscape30}} durationInFrames={STATE_MAP_FRAMES} width={CANVAS.landscape30.width} height={CANVAS.landscape30.height} fps={CANVAS.landscape30.fps} />
  <Composition id="Kit-StateMap-Demo-Vertical" component={StateMapDemoFrame} defaultProps={{canvas: CANVAS.vertical30}} durationInFrames={STATE_MAP_FRAMES} width={CANVAS.vertical30.width} height={CANVAS.vertical30.height} fps={CANVAS.vertical30.fps} />
  <KitChartHeadlineCompositions />
  <KitDataStoryCompositions />
  <KitValueShiftCompositions />
  <KitVersusCompositions />
  <KitMoneyCompositions />
  <KitRankCompositions />
  <KitBudgetCompositions />
  </>
);
