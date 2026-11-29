import React from 'react';
import {Composition, useCurrentFrame} from 'remotion';
import {SceneSequence, sceneSequenceFrames} from '../scenes';
import {createTheme} from '../tokens';
import {compileEpisode} from './compile';
import projectJson from './sample/video.project.json';
import manifestJson from './sample/data.manifest.json';
import ranking from './sample/data/sample-ranking.json';
import change from './sample/data/sample-change.json';

/** Compiled once at module load: pure and deterministic, so every frame sees the same scenes. */
export const EPISODE_DEMO = compileEpisode(projectJson, {
  file: 'src/kit/project/sample/video.project.json',
  manifest: manifestJson as never,
  datasets: {'sample-ranking': ranking, 'sample-change': change},
});

const EpisodeDemoComposition: React.FC = () => {
  const frame = useCurrentFrame();
  const theme = createTheme({canvas: EPISODE_DEMO.canvas});
  return <SceneSequence frame={frame} theme={theme} scenes={EPISODE_DEMO.scenes} atmosphere={EPISODE_DEMO.atmosphere} finish={EPISODE_DEMO.finish} />;
};

export const KitEpisodeCompositions: React.FC = () => (
  <Composition id="Kit-Episode-Demo" component={EpisodeDemoComposition} durationInFrames={sceneSequenceFrames(EPISODE_DEMO.scenes, EPISODE_DEMO.canvas.fps)} width={EPISODE_DEMO.canvas.width} height={EPISODE_DEMO.canvas.height} fps={EPISODE_DEMO.canvas.fps} />
);
