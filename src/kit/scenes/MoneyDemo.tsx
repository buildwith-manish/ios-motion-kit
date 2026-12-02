/** Demo reel for the money breakdown: the SAME data as a waterfall, a donut and a stacked bar, one scene each (made-up numbers). */
import React from 'react';
import {Composition, useCurrentFrame} from 'remotion';
import {CANVAS, createTheme} from '../tokens';
import type {Canvas} from '../tokens/types';
import {MONEY_STYLES} from './money';
import {SceneSequence} from './SceneSequence';
import {sceneSequenceFrames} from './sequence';
import type {MoneyBreakdownSceneData, SceneDefinition} from './types';
import sample from './moneySample.json';

export type MoneyDataset = 'sample' | 'two' | 'eight';

/** One scene per style, all from one data object. */
export const moneyDemoScenes = (dataset: MoneyDataset = 'sample'): SceneDefinition[] =>
  MONEY_STYLES.map((style) => ({...(sample[dataset] as unknown as MoneyBreakdownSceneData), id: `money-${style}`, type: 'breakdown' as const, duration: sample.duration, style}));

/** Fraction of each scene at which review stills are taken: the result is in and the idle loop is running. */
export const MONEY_STILL_AT = 0.85;

export const MONEY_COMPOSITION_IDS = ['Kit-Money-Demo', 'Kit-Money-Demo-Vertical'] as const;

const MoneyDemo: React.FC<{canvas: Canvas; dataset: MoneyDataset}> = ({canvas, dataset}) => {
  const frame = useCurrentFrame();
  return <SceneSequence frame={frame} theme={createTheme({canvas})} scenes={moneyDemoScenes(dataset)} atmosphere="deep-ocean" finish="light" />;
};

export const KitMoneyCompositions: React.FC = () => (
  <>
    {([[MONEY_COMPOSITION_IDS[0], CANVAS.landscape30], [MONEY_COMPOSITION_IDS[1], CANVAS.vertical30]] as const).map(([id, canvas]) => (
      <Composition key={id} id={id} component={MoneyDemo} defaultProps={{canvas, dataset: 'sample' as MoneyDataset}} durationInFrames={sceneSequenceFrames(moneyDemoScenes(), canvas.fps)} width={canvas.width} height={canvas.height} fps={canvas.fps} />
    ))}
  </>
);
