import React from 'react';
import {Composition, useCurrentFrame} from 'remotion';
import {SceneSequence} from '../scenes/SceneSequence';
import {sceneSequenceFrames} from '../scenes/sequence';
import type {SceneDefinition} from '../scenes/types';
import {CANVAS, createTheme} from '../tokens';
import type {Canvas} from '../tokens/types';

/** Scenes with plate + object. CI renders them with synthetic placeholder images (photos="placeholder"), so no assets are downloaded. */
export const PHOTOS_DEMO_SCENES: readonly SceneDefinition[] = [
  {id: 'rent', type: 'stat', duration: 4, label: 'Median rent', value: 2100, format: 'usd', plate: 'housing', object: 'house'},
  {id: 'rank', type: 'ranking', duration: 5, title: 'Share of income spent on rent', data: [{at: 0, rows: [{id: 'mia', label: 'Miami', value: 41}, {id: 'nyc', label: 'New York', value: 38}, {id: 'la', label: 'Los Angeles', value: 36}]}], plate: {name: 'housing', scrim: 'dark', blur: 12, vignette: 0.6}, object: {name: 'keys', float: false}},
  {id: 'food', type: 'hook', duration: 4, title: 'Groceries keep climbing', plate: {name: 'food', blur: 0, push: 0}, object: 'grocery-bag'},
  {id: 'plain', type: 'hook', duration: 3, title: 'No plate, no object: unchanged'},
];

const PhotosDemoComposition: React.FC<{canvas: Canvas}> = ({canvas}) => {
  const frame = useCurrentFrame();
  const theme = createTheme({canvas});
  return <SceneSequence frame={frame} theme={theme} scenes={PHOTOS_DEMO_SCENES} atmosphere="midnight-aurora" photos="placeholder" />;
};

export const KitPhotosCompositions: React.FC = () => (
  <>
    {([['Kit-Photos-Demo', CANVAS.landscape30], ['Kit-Photos-Demo-Vertical', CANVAS.vertical30]] as const).map(([id, canvas]) => (
      <Composition key={id} id={id} component={PhotosDemoComposition} defaultProps={{canvas}} durationInFrames={sceneSequenceFrames(PHOTOS_DEMO_SCENES, canvas.fps)} width={canvas.width} height={canvas.height} fps={canvas.fps} />
    ))}
  </>
);
