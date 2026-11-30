import React from 'react';
import {elevationFilter, unit} from '../tokens';
import type {ElevationKey, Theme} from '../tokens';
import {assetEntry} from './registry';
import {OBJECT_DEFAULTS, objectBox, objectPose} from './plate';
import {AssetImage} from './source';
import type {ObjectOptions} from './types';

export interface ObjectStageProps extends ObjectOptions {
  frame: number;
  /** Scene start in seconds. Default 0. */
  start?: number;
  theme: Theme;
}

/**
 * A cutout object centred in the plate column with the theme's elevation shadow, a subtle float and a spring entrance.
 * A pure function of `frame`.
 * @example <ObjectStage frame={frame} theme={theme} name="house" />
 */
export const ObjectStage: React.FC<ObjectStageProps> = ({frame, start = 0, theme, name, size = OBJECT_DEFAULTS.size, elevation = 'e3', float = true, delay}) => {
  assetEntry('object', name);
  const box = objectBox(theme, size);
  const side = box.width;
  const pose = objectPose(frame / theme.canvas.fps - start, {float, delay});
  const spec = theme.elevation?.[elevation as ElevationKey];
  return (
    <div data-kit-role="photo-object" style={{position: 'absolute', left: box.left, top: box.top, width: side, height: side, opacity: pose.opacity, transform: `translateY(${(pose.rise + pose.float) * side}px) scale(${pose.scale})`, filter: spec ? elevationFilter(spec, unit(theme)) : undefined}}>
      <AssetImage kind="object" name={name} theme={theme} style={{width: '100%', height: '100%', objectFit: 'contain', display: 'block'}} />
    </div>
  );
};
