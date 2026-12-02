/** Demo reel for the multi-row versus scene: a 3-row comparison with mixed formats, then an 8-row one with an overall total (made-up numbers). */
import React from 'react';
import {Composition, useCurrentFrame} from 'remotion';
import {CANVAS, createTheme} from '../tokens';
import type {Canvas} from '../tokens/types';
import {SceneSequence} from './SceneSequence';
import {sceneSequenceFrames} from './sequence';
import type {SceneDefinition} from './types';
import sample from './versusSample.json';

export const VERSUS_DEMO_SCENES = sample.scenes as unknown as readonly SceneDefinition[];

/** Fraction of each scene at which review stills are taken: every row has landed, the result is in and the idle loop is running. */
export const VERSUS_STILL_AT = 0.85;

export const VERSUS_COMPOSITION_IDS = ['Kit-Versus-Demo', 'Kit-Versus-Demo-Vertical'] as const;

const VersusDemo: React.FC<{canvas: Canvas}> = ({canvas}) => {
  const frame = useCurrentFrame();
  return <SceneSequence frame={frame} theme={createTheme({canvas})} scenes={VERSUS_DEMO_SCENES} atmosphere="deep-ocean" finish="light" />;
};

export const KitVersusCompositions: React.FC = () => (
  <>
    {([[VERSUS_COMPOSITION_IDS[0], CANVAS.landscape30], [VERSUS_COMPOSITION_IDS[1], CANVAS.vertical30]] as const).map(([id, canvas]) => (
      <Composition key={id} id={id} component={VersusDemo} defaultProps={{canvas}} durationInFrames={sceneSequenceFrames(VERSUS_DEMO_SCENES, canvas.fps)} width={canvas.width} height={canvas.height} fps={canvas.fps} />
    ))}
  </>
);
