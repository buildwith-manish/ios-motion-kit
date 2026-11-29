/** Own entry for the motion-pack demo: npx remotion studio src/kit/transitions/motionEntry.tsx (Kit-Motion-Demo[-Vertical], Kit-Motion-Number[-Vertical]). */
import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {withKitFonts} from '../tokens/FontGate';
import {CANVAS, type Canvas} from '../tokens';
import {MotionDemoScene, NUMBER_DEMO_SECONDS, NumberMorphDemoScene, motionDemoFrames} from './MotionDemo';

const SHAPES: {key: string; canvas: Canvas}[] = [{key: '', canvas: CANVAS.landscape30}, {key: '-Vertical', canvas: CANVAS.vertical30}];

registerRoot(withKitFonts(() => (
  <>
    {SHAPES.map(({key, canvas}) => (
      <React.Fragment key={key}>
        <Composition id={`Kit-Motion-Demo${key}`} durationInFrames={motionDemoFrames(canvas.fps)} width={canvas.width} height={canvas.height} fps={canvas.fps} defaultProps={{}} component={() => <MotionDemoScene canvas={canvas} />} />
        <Composition id={`Kit-Motion-Number${key}`} durationInFrames={Math.round(NUMBER_DEMO_SECONDS * canvas.fps)} width={canvas.width} height={canvas.height} fps={canvas.fps} defaultProps={{}} component={() => <NumberMorphDemoScene canvas={canvas} />} />
      </React.Fragment>
    ))}
  </>
)));
