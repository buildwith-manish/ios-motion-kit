import React from 'react';
import type {Rect} from '../transitions/types';
import {sharedElement, type SharedElementSpring} from './sharedElement';

export interface MorphSceneProps {
  frame: number;
  fps: number;
  from: Rect;
  to: Rect;
  start: number;
  duration: number;
  spring?: SharedElementSpring;
  /** The same child is drawn in the morphing box (from rect before start, to rect after the overlap), uniformly fitted from its `from`-sized layout. */
  children: React.ReactNode;
}

/** Renders one child in the shared-element rect across the transition overlap. Pure function of `frame`. */
export const MorphScene: React.FC<MorphSceneProps> = ({frame, fps, from, to, start, duration, spring, children}) => {
  const {rect} = sharedElement({from, to, frame, fps, start, duration, spring});
  const s = Math.min(rect.width / (from.width || 1), rect.height / (from.height || 1));
  const w = from.width * s;
  const h = from.height * s;
  return (
    <div style={{position: 'absolute', left: rect.x, top: rect.y, width: rect.width, height: rect.height, borderRadius: rect.radius || undefined, overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: (rect.width - w) / 2, top: (rect.height - h) / 2, width: from.width, height: from.height, transformOrigin: '0 0', transform: `scale(${s})`}}>{children}</div>
    </div>
  );
};
