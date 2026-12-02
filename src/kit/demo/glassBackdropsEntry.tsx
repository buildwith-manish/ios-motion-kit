/** Entry for Kit-GlassBackdrops-Demo[-Vertical]: the four glass tiers over the baked US map, then over a real line chart (6 s, 30 fps). Imports only pre-loop code, so the before/after stills can render it on an older tree. */
import React from 'react';
import {Composition, registerRoot, useCurrentFrame} from 'remotion';
import {withKitFonts} from '../tokens/FontGate';
import {CANVAS, type Canvas} from '../tokens';
import {GLASS_BACKDROPS_SECONDS, GlassBackdropsView} from './GlassBackdropsDemo';

const SHAPES: {key: string; canvas: Canvas}[] = [{key: '', canvas: CANVAS.landscape30}, {key: '-Vertical', canvas: CANVAS.vertical30}];
const Scene: React.FC<{canvas: Canvas}> = ({canvas}) => <GlassBackdropsView frame={useCurrentFrame()} canvas={canvas} />;

registerRoot(withKitFonts(() => (
  <>
    {SHAPES.map(({key, canvas}) => (
      <Composition key={key} id={`Kit-GlassBackdrops-Demo${key}`} durationInFrames={GLASS_BACKDROPS_SECONDS * canvas.fps} width={canvas.width} height={canvas.height} fps={canvas.fps} defaultProps={{}}
        component={() => <Scene canvas={canvas} />} />
    ))}
  </>
)));
