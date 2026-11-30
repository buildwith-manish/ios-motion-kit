import React from 'react';
import {px} from '../tokens';
import type {Theme} from '../tokens';
import {rgba} from '../tokens/color';
import {assetEntry} from './registry';
import {platePush, plateRegions, resolvePlate, scrimColor} from './plate';
import {AssetImage} from './source';
import type {PlateOptions} from './types';

export interface PhotoLayerProps extends PlateOptions {
  frame: number;
  /** Scene start in seconds (the push is measured from it). Default 0. */
  start?: number;
  theme: Theme;
}

/**
 * Topic plate behind scene content: the left third of the canvas (top third in portrait), blurred, scrimmed, vignetted,
 * fading into the page background on the content side, with a slow push. A pure function of `frame`.
 * @example <PhotoLayer frame={frame} theme={theme} name="housing" scrim="dark" blur={8} />
 */
export const PhotoLayer: React.FC<PhotoLayerProps> = ({frame, start = 0, theme, ...options}) => {
  assetEntry('plate', options.name);
  const o = resolvePlate(options);
  const {plate, axis} = plateRegions(theme.canvas);
  const time = frame / theme.canvas.fps - start;
  const push = platePush(time, o);
  const ink = scrimColor(theme, o.scrim);
  const fade = axis === 'x' ? 'to right' : 'to bottom';
  const blur = px(theme, o.blur);
  const bleed = 1 + (blur * 2) / Math.min(plate.width, plate.height);
  const mask = `linear-gradient(${fade}, ${theme.colors.background.deep} 62%, transparent)`;
  return (
    <div data-kit-role="photo-plate" style={{position: 'absolute', left: plate.left, top: plate.top, width: plate.width, height: plate.height, overflow: 'hidden', WebkitMaskImage: mask, maskImage: mask}}>
      <div style={{position: 'absolute', inset: 0, transform: `scale(${bleed * push.scale})`, transformOrigin: axis === 'x' ? 'left center' : 'center top', filter: blur > 0 ? `blur(${blur}px)` : undefined}}>
        <AssetImage kind="plate" name={o.name} theme={theme} style={{width: '100%', height: '100%', objectFit: 'cover', display: 'block'}} />
      </div>
      <div style={{position: 'absolute', inset: 0, background: rgba(ink, o.scrimStrength)}} />
      <div style={{position: 'absolute', inset: 0, background: `radial-gradient(ellipse at center, transparent 45%, ${rgba(theme.colors.background.deep, o.vignette)} 100%)`}} />
    </div>
  );
};
