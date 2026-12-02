/** Demo reel for the valueChange "worth after adjusting" scenes: a loss, a gain and a lower-is-better case (made-up numbers). */
import React from 'react';
import {Composition, useCurrentFrame} from 'remotion';
import {CANVAS, createTheme} from '../tokens';
import type {Canvas} from '../tokens/types';
import {SceneSequence} from './SceneSequence';
import {sceneSequenceFrames} from './sequence';
import type {SceneDefinition} from './types';
import sample from './valueShiftSample.json';

export const VALUE_SHIFT_DEMO_SCENES = sample.scenes as unknown as readonly SceneDefinition[];

/** Fraction of each scene at which review stills are taken: every part has landed and the idle loop is running. */
export const VALUE_SHIFT_STILL_AT = 0.85;

export const VALUE_SHIFT_COMPOSITION_IDS = ['Kit-ValueShift-Demo', 'Kit-ValueShift-Demo-Vertical'] as const;

const ValueShiftDemo: React.FC<{canvas: Canvas}> = ({canvas}) => {
  const frame = useCurrentFrame();
  return <SceneSequence frame={frame} theme={createTheme({canvas})} scenes={VALUE_SHIFT_DEMO_SCENES} atmosphere="deep-ocean" finish="light" />;
};

export const KitValueShiftCompositions: React.FC = () => (
  <>
    {([[VALUE_SHIFT_COMPOSITION_IDS[0], CANVAS.landscape30], [VALUE_SHIFT_COMPOSITION_IDS[1], CANVAS.vertical30]] as const).map(([id, canvas]) => (
      <Composition key={id} id={id} component={ValueShiftDemo} defaultProps={{canvas}} durationInFrames={sceneSequenceFrames(VALUE_SHIFT_DEMO_SCENES, canvas.fps)} width={canvas.width} height={canvas.height} fps={canvas.fps} />
    ))}
  </>
);
