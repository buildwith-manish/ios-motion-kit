/** Separate entry for Kit-GlassLoop-Demo[-Vertical]: glass over a real map and chart, then a 10 s seamless loop scene. 30 fps, 16 s. Needs `npm run kit:fetch-data` (baked map). */
import React from 'react';
import {Composition, registerRoot, useCurrentFrame} from 'remotion';
import {withKitFonts} from '../tokens/FontGate';
import {CANVAS, type Canvas} from '../tokens';
import {GLASS_LOOP_DEMO_SECONDS, GlassLoopView} from './GlassLoopDemo';

const SHAPES: {key: string; canvas: Canvas}[] = [{key: '', canvas: CANVAS.landscape30}, {key: '-Vertical', canvas: CANVAS.vertical30}];

const Scene: React.FC<{canvas: Canvas}> = ({canvas}) => <GlassLoopView frame={useCurrentFrame()} canvas={canvas} />;

registerRoot(withKitFonts(() => (
  <>
    {SHAPES.map(({key, canvas}) => (
      <Composition key={key} id={`Kit-GlassLoop-Demo${key}`} durationInFrames={GLASS_LOOP_DEMO_SECONDS * canvas.fps} width={canvas.width} height={canvas.height} fps={canvas.fps} defaultProps={{}}
        component={() => <Scene canvas={canvas} />} />
    ))}
  </>
)));
