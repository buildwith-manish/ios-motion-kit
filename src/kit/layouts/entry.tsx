/** Own entry for the layout demo: npx remotion studio src/kit/layouts/entry.tsx (Kit-Layout-Demo, -Vertical, -Square). */
import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {withKitFonts} from '../tokens/FontGate';
import {CANVAS, type Canvas} from '../tokens';
import {LayoutDemoScene, layoutDemoFrames} from './LayoutDemo';

const SQUARE: Canvas = {fps: 30, width: 1080, height: 1080};
const SHAPES: {key: string; canvas: Canvas}[] = [{key: '', canvas: CANVAS.landscape30}, {key: '-Vertical', canvas: CANVAS.vertical30}, {key: '-Square', canvas: SQUARE}];

registerRoot(withKitFonts(() => (
  <>
    {SHAPES.map(({key, canvas}) => (
      <Composition key={key} id={`Kit-Layout-Demo${key}`} durationInFrames={layoutDemoFrames(canvas.fps)} width={canvas.width} height={canvas.height} fps={canvas.fps} defaultProps={{}} component={() => <LayoutDemoScene canvas={canvas} />} />
    ))}
  </>
)));
