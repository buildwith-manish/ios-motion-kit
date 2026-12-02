/** Demo reel for the ranked countdown: a 10-item and a 5-item ranking from JSON (made-up numbers), landscape and vertical. */
import React from 'react';
import {Composition, useCurrentFrame} from 'remotion';
import {CANVAS, createTheme} from '../tokens';
import type {Canvas} from '../tokens/types';
import {SceneSequence} from './SceneSequence';
import {sceneSequenceFrames} from './sequence';
import type {RankingSceneData, SceneDefinition} from './types';
import sample from './rankSample.json';

export type RankDataset = 'ten' | 'five';

/** One scene from a dataset of the sample JSON. */
export const rankDemoScenes = (dataset: RankDataset = 'ten'): SceneDefinition[] => [
  {...(sample[dataset] as unknown as RankingSceneData), id: `rank-${dataset}`, type: 'ranking' as const},
];

/** Fraction of the scene at which review stills are taken: #1 has landed and the idle loop is running. */
export const RANK_STILL_AT = 0.92;

export const RANK_COMPOSITION_IDS = ['Kit-Rank-Demo-10', 'Kit-Rank-Demo-5', 'Kit-Rank-Demo-10-Vertical', 'Kit-Rank-Demo-5-Vertical'] as const;

const RankDemo: React.FC<{canvas: Canvas; dataset: RankDataset}> = ({canvas, dataset}) => {
  const frame = useCurrentFrame();
  return <SceneSequence frame={frame} theme={createTheme({canvas})} scenes={rankDemoScenes(dataset)} atmosphere="deep-ocean" finish="light" />;
};

export const KitRankCompositions: React.FC = () => (
  <>
    {([
      [RANK_COMPOSITION_IDS[0], CANVAS.landscape30, 'ten'],
      [RANK_COMPOSITION_IDS[1], CANVAS.landscape30, 'five'],
      [RANK_COMPOSITION_IDS[2], CANVAS.vertical30, 'ten'],
      [RANK_COMPOSITION_IDS[3], CANVAS.vertical30, 'five'],
    ] as const).map(([id, canvas, dataset]) => (
      <Composition key={id} id={id} component={RankDemo} defaultProps={{canvas, dataset: dataset as RankDataset}} durationInFrames={sceneSequenceFrames(rankDemoScenes(dataset), canvas.fps)} width={canvas.width} height={canvas.height} fps={canvas.fps} />
    ))}
  </>
);
