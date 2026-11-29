import React from 'react';
import {lookOf, radius, rgba, scaleStyle, space, textStyle, unit} from '../tokens';
import type {Theme} from '../tokens';
import type {ChannelPack} from './channelPack';

export const THUMB_CANVAS = {width: 1280, height: 720, fps: 30} as const;

/** Hero size (design px, 120..200) that keeps `text` inside ~1650 design px on one line. Pure. */
export const thumbNumberSize = (text: string): number => Math.max(120, Math.min(200, Math.floor(1650 / (Math.max(1, text.length) * 0.62))));

export interface ChannelLockupProps {theme: Theme; pack: ChannelPack; /** Tile side in design px. Default 96. */ tile?: number}

/** Monogram lockup: accent tile + letters (+ name / tagline). Theme tokens only, so it holds on light and dark. */
export const ChannelLockup: React.FC<ChannelLockupProps> = ({theme, pack, tile = 96}) => {
  const u = unit(theme);
  const {layout, tagline} = pack.lockup;
  const side = tile * u;
  const stacked = layout === 'stacked';
  return (
    <div style={{display: 'flex', flexDirection: stacked ? 'column' : 'row', alignItems: stacked ? 'flex-start' : 'center', gap: space(theme, 4)}}>
      <div style={{width: side, height: side, borderRadius: radius(theme, 'lg'), background: theme.colors.accent, color: theme.colors.onAccent, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: theme.fonts.display, fontWeight: theme.weights.bold, fontSize: side * (pack.monogram.length > 2 ? 0.34 : 0.42), letterSpacing: '-0.02em', boxShadow: `0 ${4 * u}px ${16 * u}px ${rgba(theme.colors.accent, 0.35)}`}}>
        {pack.monogram.toUpperCase()}
      </div>
      {layout !== 'tile-only' && (
        <div>
          <div data-qa-role="secondary" style={{...textStyle(theme, 'title', {weight: 'bold'}), fontSize: 40 * u, lineHeight: 1.1, whiteSpace: 'nowrap'}}>{pack.name}</div>
          {tagline && <div style={{...textStyle(theme, 'body', {color: 'secondary'}), fontSize: 30 * u, whiteSpace: 'nowrap'}}>{tagline}</div>}
        </div>
      )}
    </div>
  );
};

export interface ThumbnailProps {
  theme: Theme;
  pack: ChannelPack;
  /** Hero number as text, e.g. "$4,820". Max 9 characters. */
  number: string;
  /** Short label under the number, max 40 characters. */
  label: string;
  /** Rank badge value, 1-99. */
  rank: number;
}

/** 1280x720 thumbnail: hero number, short label, rank badge, brand lockup. Static, pure, tokens only; sits inside the title safe area. */
export const Thumbnail: React.FC<ThumbnailProps> = ({theme, pack, number, label, rank}) => {
  if (number.length < 1 || number.length > 9) throw new RangeError(`Thumbnail: number "${number}" must be 1-9 characters`);
  if (label.length < 1 || label.length > 40) throw new RangeError('Thumbnail: label must be 1-40 characters');
  if (!Number.isInteger(rank) || rank < 1 || rank > 99) throw new RangeError('Thumbnail: rank must be an integer 1-99');
  const u = unit(theme);
  const c = theme.colors;
  const a = (lookOf(theme).lightDir.angleDeg * Math.PI) / 180;
  const cx = 50 + 38 * Math.sin(a), cy = 50 - 38 * Math.cos(a);
  const p = (n: number) => n * u;
  return (
    <div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: c.background.base, color: c.text.primary, fontFamily: theme.fonts.body}}>
      <div style={{position: 'absolute', inset: 0, background: `radial-gradient(ellipse at ${cx}% ${cy}%, ${rgba(c.background.lift, 0.85)} 0%, ${rgba(c.background.lift, 0)} 62%), radial-gradient(ellipse at 100% 100%, ${rgba(c.background.deep, 0.9)} 0%, ${rgba(c.background.deep, 0)} 55%)`}} />
      <div style={{position: 'absolute', left: p(96), top: p(150)}}><ChannelLockup theme={theme} pack={pack} /></div>
      <div data-qa-role="secondary" style={{position: 'absolute', right: p(96), top: p(150), width: p(150), height: p(150), borderRadius: '50%', background: c.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', ...textStyle(theme, 'number', {weight: 'bold'}), color: c.onAccent, fontSize: p(72), boxShadow: `0 ${p(8)}px ${p(28)}px ${rgba(c.accent, 0.35)}`}}>
        #{rank}
      </div>
      <div data-kit-role="hero" style={{position: 'absolute', left: p(96), top: p(380), width: p(1728), ...scaleStyle(theme, 'hero', {tabular: true}), fontSize: p(thumbNumberSize(number)), lineHeight: 1.05, whiteSpace: 'nowrap', color: c.text.primary}}>{number}</div>
      <div data-qa-role="label" style={{position: 'absolute', left: p(96), top: p(640), width: p(1728), ...textStyle(theme, 'title', {weight: 'bold', color: 'secondary'}), fontSize: p(56), whiteSpace: 'nowrap'}}>{label}</div>
      <div style={{position: 'absolute', left: p(96), top: p(626), width: p(180), height: p(6), borderRadius: p(3), background: c.accent}} />
    </div>
  );
};
