/** Demo reel for the data-story scenes (neutral sample data). */
import React from 'react';
import {Composition, useCurrentFrame} from 'remotion';
import {CANVAS, createTheme} from '../tokens';
import type {Canvas} from '../tokens/types';
import {SceneSequence} from './SceneSequence';
import {sceneSequenceFrames} from './sequence';
import type {SceneDefinition} from './types';

export const DATA_STORY_DEMO_SCENES: readonly SceneDefinition[] = [
  {
    id: 'ds-waterfall', type: 'waterfall', duration: 5, title: 'How the total changes', choreo: true, format: 'usd',
    startValue: {id: 'start', label: 'Start', value: 900},
    steps: [{id: 'a', label: 'Item A', delta: -220}, {id: 'b', label: 'Item B', delta: 140}, {id: 'c', label: 'Item C', delta: -310}],
    end: {label: 'Left'},
  },
  {
    id: 'ds-change', type: 'valueChange', duration: 5, title: 'What changed', label: 'Monthly amount', from: 4200, to: 3150, format: 'usd',
  },
  {
    id: 'ds-versus', type: 'versus', duration: 5, title: 'Which costs less?', better: 'lower', format: 'usd',
    a: {label: 'Option A', value: 1840, lines: ['Paid monthly']}, b: {label: 'Option B', value: 2210, lines: ['Paid yearly']},
  },
  {
    id: 'ds-bump', type: 'rankChange', duration: 5, title: 'Who moved', highlight: 'b', stages: ['Before', 'Midway', 'Now'],
    items: [{id: 'a', label: 'Alpha', ranks: [1, 2, 3]}, {id: 'b', label: 'Beta', ranks: [4, 3, 1]}, {id: 'c', label: 'Gamma', ranks: [2, 1, 2]}, {id: 'd', label: 'Delta', ranks: [3, 4, 4]}],
  },
  {
    id: 'ds-steps', type: 'stepChart', duration: 5, title: 'Price by usage tier', xMax: 800, format: 'usd',
    tiers: [{from: 0, value: 20}, {from: 200, value: 35}, {from: 400, value: 55}, {from: 600, value: 90}],
  },
  {
    id: 'ds-recap', type: 'recap', duration: 5, title: 'Top five', format: 'usd',
    rows: [1, 2, 3, 4, 5].map((n) => ({id: `t${n}`, label: `Entry ${n}`, value: 3000 - n * 210})),
  },
  {
    id: 'ds-method', type: 'method', duration: 5, title: 'How we got these numbers', bullets: ['Sample figures for this demo', 'Rounded to whole units'], source: 'Demo data', asOf: 'As of 2026',
  },
  {
    id: 'ds-ranking', type: 'longRanking', duration: 5, title: 'Where each entry lands', highlight: 'r17', format: 'int',
    rows: Array.from({length: 30}, (_, i) => ({id: `r${i}`, label: `Entry ${i + 1}`, value: 3000 - i * 70})),
  },
  {
    id: 'ds-breakdown', type: 'breakdown', duration: 5, title: 'What makes up the total', highlight: 'a',
    parts: [{id: 'a', label: 'Part A', value: 520}, {id: 'b', label: 'Part B', value: 260}, {id: 'c', label: 'Part C', value: 140}, {id: 'd', label: 'Other', value: 80}],
  },
];

const DataStoryDemo: React.FC<{canvas: Canvas}> = ({canvas}) => {
  const frame = useCurrentFrame();
  return <SceneSequence frame={frame} theme={createTheme({canvas})} scenes={DATA_STORY_DEMO_SCENES} atmosphere="deep-ocean" finish="light" />;
};

export const KitDataStoryCompositions: React.FC = () => (
  <>
    {([['Kit-DataStory-Demo', CANVAS.landscape30], ['Kit-DataStory-Demo-Vertical', CANVAS.vertical30]] as const).map(([id, canvas]) => (
      <Composition key={id} id={id} component={DataStoryDemo} defaultProps={{canvas}} durationInFrames={sceneSequenceFrames(DATA_STORY_DEMO_SCENES, canvas.fps)} width={canvas.width} height={canvas.height} fps={canvas.fps} />
    ))}
  </>
);
