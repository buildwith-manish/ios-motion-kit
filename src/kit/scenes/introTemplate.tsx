import React from 'react';
import {channelTheme} from '../brand/channelPack';
import {IntroSting} from '../intro/IntroSting';
import type {Theme} from '../tokens/types';
import type {IntroSceneData} from './types';

export interface IntroSceneProps {
  frame: number;
  /** Scene start in seconds. */
  start: number;
  theme: Theme;
  scene: IntroSceneData;
}

/** Channel intro as a scene: IntroSting driven by the project's channelPack, local frame = frame - start. */
export const IntroScene: React.FC<IntroSceneProps> = ({frame, start, theme, scene}) => {
  if (!scene.channelPack) throw new Error(`intro scene \"${scene.id}\": channelPack is missing (set \"channelPack\" in the project file)`);
  const fps = theme.canvas.fps;
  const local = Math.max(0, frame - Math.round(start * fps));
  return <IntroSting frame={local} theme={channelTheme(scene.channelPack, 'dark', theme.canvas)} pack={scene.channelPack} variant={scene.variant ?? 'tile'} duration={scene.duration} hitAt={scene.hitAt} fps={fps} />;
};
