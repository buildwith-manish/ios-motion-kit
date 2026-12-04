/** Demo reel for the budgetBar scene: a normal remainder, a tiny one (minimum sliver + magnifier) and a negative one. Made-up numbers (budgetSample.json). */
import React from 'react';
import {Composition, useCurrentFrame} from 'remotion';
import {CANVAS, createTheme} from '../tokens';
import type {Canvas} from '../tokens/types';
import {SceneSequence} from './SceneSequence';
import {sceneSequenceFrames} from './sequence';
import type {SceneDefinition} from './types';
import sample from './budgetSample.json';

export const BUDGET_DEMO_SCENES = sample.scenes as unknown as readonly SceneDefinition[];

/** Fraction of each scene at which review stills are taken: the bar has settled and the idle caption is up. */
export const BUDGET_STILL_AT = 0.85;

export const BUDGET_COMPOSITION_IDS = ['Kit-Budget-Demo', 'Kit-Budget-Demo-Vertical'] as const;

const BudgetDemo: React.FC<{canvas: Canvas}> = ({canvas}) => {
  const frame = useCurrentFrame();
  return <SceneSequence frame={frame} theme={createTheme({canvas})} scenes={BUDGET_DEMO_SCENES} atmosphere="deep-ocean" finish="light" />;
};

export const KitBudgetCompositions: React.FC = () => (
  <>
    {([[BUDGET_COMPOSITION_IDS[0], CANVAS.landscape30], [BUDGET_COMPOSITION_IDS[1], CANVAS.vertical30]] as const).map(([id, canvas]) => (
      <Composition key={id} id={id} component={BudgetDemo} defaultProps={{canvas}} durationInFrames={sceneSequenceFrames(BUDGET_DEMO_SCENES, canvas.fps)} width={canvas.width} height={canvas.height} fps={canvas.fps} />
    ))}
  </>
);
