/** Own entry for the chart demos: npx remotion studio src/kit/charts/entry.tsx (Kit-ChartSkins-Demo[-Vertical]). */
import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {withKitFonts} from '../tokens/FontGate';
import {CANVAS, type Canvas} from '../tokens';
import {SKIN_DEMO_BEAT, SKIN_DEMO_BEATS, SkinDemoScene} from './SkinDemo';

const SHAPES: {key: string; canvas: Canvas}[] = [{key: '', canvas: CANVAS.landscape30}, {key: '-Vertical', canvas: CANVAS.vertical30}];

registerRoot(withKitFonts(() => (
  <>
    {SHAPES.map(({key, canvas}) => (
      <Composition key={`skins${key}`} id={`Kit-ChartSkins-Demo${key}`} durationInFrames={SKIN_DEMO_BEAT * SKIN_DEMO_BEATS.length} width={canvas.width} height={canvas.height} fps={canvas.fps} defaultProps={{}} component={() => <SkinDemoScene canvas={canvas} />} />
    ))}
  </>
)));
