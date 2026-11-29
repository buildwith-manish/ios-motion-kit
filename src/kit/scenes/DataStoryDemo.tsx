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
];

const DataStoryDemo: React.FC<{canvas: Canvas}> = ({canvas}) => {
  const frame = useCurrentFrame();
  return <SceneSequence frame={frame} theme={createTheme('midnight', {canvas})} scenes={DATA_STORY_DEMO_SCENES} atmosphere="deep-ocean" finish="light" />;
};

export const KitDataStoryCompositions: React.FC = () => (
  <>
    {([['Kit-DataStory-Demo', CANVAS.landscape30], ['Kit-DataStory-Demo-Vertical', CANVAS.portrait30]] as const).map(([id, canvas]) => (
      <Composition key={id} id={id} component={DataStoryDemo} defaultProps={{canvas}} durationInFrames={sceneSequenceFrames(DATA_STORY_DEMO_SCENES, canvas.fps)} width={canvas.width} height={canvas.height} fps={canvas.fps} />
    ))}
  </>
);
