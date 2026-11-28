import React from 'react';
import {Composition, useCurrentFrame} from 'remotion';
import {SceneSequence} from '../scenes/SceneSequence';
import {sceneSequenceFrames} from '../scenes/sequence';
import type {SceneDefinition} from '../scenes/types';
import {CANVAS, createTheme, radius} from '../tokens';
import type {Canvas} from '../tokens/types';
import type {Rect} from '../transitions/types';

const mk = (c: Canvas): {card: Rect; full: Rect; sheet: Rect} => ({
  card: {x: c.width * 0.35, y: c.height * 0.5, width: c.width * 0.3, height: c.height * 0.35, radius: 48},
  full: {x: 0, y: 0, width: c.width, height: c.height, radius: 0},
  sheet: {x: c.width * 0.1, y: c.height * 0.25, width: c.width * 0.8, height: c.height * 0.75, radius: 64},
});

const scenesFor = (c: Canvas): readonly SceneDefinition[] => {
  const r = mk(c);
  return [
    {id: 'number', type: 'hook', duration: 3, title: 'One number', morph: {id: 'hero', fromRect: r.card, toRect: r.card}},
    {id: 'full', type: 'hook', duration: 3, title: 'Fills the screen', transition: {kind: 'blurDissolve', duration: 0.8}, morph: {id: 'hero', fromRect: r.card, toRect: r.full}},
    {id: 'card', type: 'hook', duration: 3, title: 'One card', morph: {id: 'hero2', fromRect: r.full, toRect: r.full}},
    {id: 'sheet', type: 'hook', duration: 3, title: 'Becomes a sheet', morph: {id: 'hero2', fromRect: r.full, toRect: r.sheet}},
  ];
};

const MorphDemoComposition: React.FC<{canvas: Canvas}> = ({canvas}) => {
  const frame = useCurrentFrame();
  const theme = createTheme({canvas});
  const content = (id: string): React.ReactNode => (
    <div style={{width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: theme.colors.accent, color: theme.colors.onAccent, fontFamily: theme.fonts.display, fontWeight: theme.weights.bold, fontSize: 160, borderRadius: radius(theme, 'xl')}}>
      {id === 'hero' ? '42' : 'Card'}
    </div>
  );
  return <SceneSequence frame={frame} theme={theme} scenes={scenesFor(canvas)} atmosphere="midnight-aurora" morphs={content} />;
};

export const KitMorphCompositions: React.FC = () => (
  <>
    {([['Kit-Morph-Demo', CANVAS.landscape60]] as const).map(([id, canvas]) => (
      <Composition key={id} id={id} component={MorphDemoComposition} defaultProps={{canvas}} durationInFrames={sceneSequenceFrames(scenesFor(canvas), canvas.fps)} width={canvas.width} height={canvas.height} fps={canvas.fps} />
    ))}
  </>
);
