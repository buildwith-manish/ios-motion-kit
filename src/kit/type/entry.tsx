/** Own entry for the type-system demo: npx remotion studio src/kit/type/entry.tsx (Kit-TypeSystem-Demo, Kit-TypeSystem-Demo-Vertical). */
import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {withKitFonts} from '../tokens/FontGate';
import {CANVAS, type Canvas} from '../tokens';
import {TYPE_DEMO_BEAT, TYPE_DEMO_BEATS, TypeSystemDemoScene} from './TypeSystemDemo';

const SHAPES: {key: string; canvas: Canvas}[] = [{key: '', canvas: CANVAS.landscape30}, {key: '-Vertical', canvas: CANVAS.vertical30}];

registerRoot(withKitFonts(() => (
  <>
    {SHAPES.map(({key, canvas}) => (
      <Composition key={key} id={`Kit-TypeSystem-Demo${key}`} durationInFrames={TYPE_DEMO_BEAT * TYPE_DEMO_BEATS} width={canvas.width} height={canvas.height} fps={canvas.fps} defaultProps={{}} component={() => <TypeSystemDemoScene canvas={canvas} />} />
    ))}
  </>
)));
