/** Own entry for the style-pack demo: npx remotion studio src/kit/styles/entry.tsx (Kit-Style-Demo, Kit-Style-Demo-Vertical). */
import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {withKitFonts} from '../tokens/FontGate';
import {CANVAS, type Canvas} from '../tokens';
import {STYLE_DEMO_BEAT, STYLE_DEMO_SCENES, StyleDemoScene} from './StyleDemo';

const SHAPES: {key: string; canvas: Canvas}[] = [{key: '', canvas: CANVAS.landscape30}, {key: '-Vertical', canvas: CANVAS.vertical30}];

registerRoot(withKitFonts(() => (
  <>
    {SHAPES.map(({key, canvas}) => (
      <Composition key={key} id={`Kit-Style-Demo${key}`} durationInFrames={STYLE_DEMO_BEAT * STYLE_DEMO_SCENES.length} width={canvas.width} height={canvas.height} fps={canvas.fps} defaultProps={{}} component={() => <StyleDemoScene canvas={canvas} />} />
    ))}
  </>
)));
