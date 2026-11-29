/** Own entry for the gallery: npx remotion studio src/kit/gallery/entry.tsx (Kit-Gallery, -Vertical, -Square). */
import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {withKitFonts} from '../tokens/FontGate';
import {CANVAS, type Canvas} from '../tokens';
import {GalleryScene} from './GalleryDemo';
import {galleryFrames} from './matrix';

const SQUARE: Canvas = {fps: 30, width: 1080, height: 1080};
const SHAPES: {key: string; canvas: Canvas}[] = [{key: '', canvas: CANVAS.landscape30}, {key: '-Vertical', canvas: CANVAS.vertical30}, {key: '-Square', canvas: SQUARE}];

registerRoot(withKitFonts(() => (
  <>
    {SHAPES.map(({key, canvas}) => (
      <Composition key={key} id={`Kit-Gallery${key}`} durationInFrames={galleryFrames(canvas.fps)} width={canvas.width} height={canvas.height} fps={canvas.fps} defaultProps={{}} component={() => <GalleryScene canvas={canvas} />} />
    ))}
  </>
)));
