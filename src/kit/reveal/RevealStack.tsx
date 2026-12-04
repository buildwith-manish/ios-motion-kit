import React from 'react';
import type {CSSProperties, ReactNode} from 'react';
import {space, unit} from '../tokens';
import type {Theme} from '../tokens';
import {
  REVEAL_STACK_DEFAULT_MAX_VISIBLE_DEPTH,
  revealStackState,
  type RevealStackOrientation,
  type RevealStackStateOptions,
  type RevealStackVariation,
} from './revealStack';

export interface RevealStackItem {
  id: string;
  content: ReactNode;
  /** Optional callout slot. Its entry side follows the card's resolved variation. */
  callout?: ReactNode;
}

export interface RevealStackProps extends RevealStackStateOptions {
  frame: number;
  theme: Theme;
  items: readonly RevealStackItem[];
  /** Index of the logical top card. */
  currentIndex: number;
  /** Absolute second each item became top, one per item and strictly increasing. */
  revealTimes: readonly number[];
  /** Canvas px box occupied by the stack. */
  width: number;
  height: number;
  orientation?: RevealStackOrientation;
  variation?: RevealStackVariation;
  maxVisibleDepth?: number;
  style?: CSSProperties;
}

const finiteBox = (value: number, name: string): number => {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError(`RevealStack: ${name} must be positive and finite`);
  return value;
};

/** A deterministic depth stack of reveal cards. Use `RankCard` for the card content or pass any slot content. */
export const RevealStack: React.FC<RevealStackProps> = ({frame, theme, items, currentIndex, revealTimes, width, height, orientation = 'stack', variation = 'none', maxVisibleDepth = REVEAL_STACK_DEFAULT_MAX_VISIBLE_DEPTH, style, ...stateOptions}) => {
  const w = finiteBox(width, 'width');
  const h = finiteBox(height, 'height');
  if (items.length !== revealTimes.length) throw new RangeError('RevealStack: items and revealTimes must have the same length');
  const u = unit(theme);
  const time = frame / theme.canvas.fps;
  const state = revealStackState(time, currentIndex, revealTimes, {...stateOptions, orientation, variation, maxVisibleDepth});
  const rail = orientation !== 'stack';
  const railRoom = rail ? Math.min(space(theme, 16), Math.max(space(theme, 8), h * 0.14)) : 0;
  const cardTop = orientation === 'topRail' ? railRoom : 0;
  const cardHeight = rail ? h - railRoom : h;
  const cameraOrigin = state.camera.direction < 0 ? '35% 50%' : state.camera.direction > 0 ? '65% 50%' : '50% 50%';
  const cameraStyle: CSSProperties = {
    position: 'absolute',
    inset: 0,
    transform: `translateX(${state.camera.x * u}px) scale(${state.camera.scale})`,
    transformOrigin: cameraOrigin,
  };
  return (
    <div data-kit-role="hero" style={{position: 'relative', width: w, height: h, ...style}}>
      <div style={cameraStyle}>
        {state.cards.map((card) => {
          const item = items[card.index];
          const active = card.index === currentIndex;
          const callout = active && item.callout !== undefined && card.calloutSide !== 'none';
          const calloutStyle: CSSProperties = {
            position: 'absolute',
            top: '22%',
            maxWidth: w * 0.42,
            transform: `translateX(${(card.calloutSide === 'left' ? -1 : 1) * (1 - card.enter) * space(theme, 8)}px)`,
            opacity: Math.min(1, card.enter * 1.4),
            ...(card.calloutSide === 'left' ? {right: '100%'} : {left: '100%'}),
          };
          return (
            <div key={item.id} style={{position: 'absolute', left: 0, top: cardTop, width: w, height: cardHeight, zIndex: card.zIndex, opacity: card.opacity, transform: `translate3d(${card.x * u}px, ${card.y * u}px, 0) scale(${card.scale})`, transformOrigin: '50% 50%'}}>
              <div style={{width: '100%', height: '100%', position: 'relative'}}>{item.content}</div>
              {callout && (
                <div
                  data-kit-role="secondary"
                  style={calloutStyle}
                >
                  {item.callout}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
