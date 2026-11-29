import React from 'react';
import {rgba} from '../tokens';
import type {Theme} from '../tokens';
import {trackingFor} from '../tokens/typeScale';
import type {ChannelPack} from './channelPack';
import {cropStyle, layoutSlots, outlineFilter, THUMB_H, THUMB_W, withAccent, type FaceCrop, type GainLoss, type Slot, type ThumbSpec} from './thumbLab';

/** Arrow drawn as SVG (not a glyph), so it never depends on the font subset. */
export const GainLossArrow: React.FC<{dir: GainLoss['arrow']; size: number; color: string}> = ({dir, size, color}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{flex: 'none'}}>
    {dir === 'up' && <path d="M12 3 L22 20 H2 Z" fill={color} />}
    {dir === 'down' && <path d="M12 21 L22 4 H2 Z" fill={color} />}
    {dir === 'flat' && <rect x="2" y="9" width="20" height="6" rx="2" fill={color} />}
  </svg>
);

/** Gain/loss number badge: arrow + sign + number on an accent pill, so meaning never relies on colour alone. */
export const GainLossBadge: React.FC<{theme: Theme; gl: GainLoss; box: Slot['box']; fontPx: number}> = ({theme, gl, box, fontPx}) => (
  <div data-kit-role="secondary" data-gain-loss={gl.tone} style={{position: 'absolute', left: box.left, top: box.top, width: box.right - box.left, height: box.bottom - box.top, borderRadius: (box.bottom - box.top) / 2, background: theme.colors.accent, color: theme.colors.onAccent, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: fontPx * 0.3, fontFamily: theme.fonts.body, fontWeight: theme.weights.bold, fontSize: fontPx, lineHeight: 1, whiteSpace: 'nowrap'}}>
    <GainLossArrow dir={gl.arrow} size={fontPx * 0.8} color={theme.colors.onAccent} />
    <span>{gl.text}</span>
  </div>
);

export interface FaceCutoutProps {theme: Theme; box: Slot['box']; crop: FaceCrop; /** Licensed transparent PNG (docs/assets.md). No background removal here. */ src?: string; /** Outline colour, default theme text. */ outline?: string; /** Outline px, default 2. */ outlinePx?: number}
/** Existing transparent PNG cutout with a hairline outline (crisp 4-way drop-shadow). Without `src` a drawn placeholder keeps the layout reviewable. */
export const FaceCutout: React.FC<FaceCutoutProps> = ({theme, box, crop, src, outline, outlinePx = 2}) => {
  const {scale, originY} = cropStyle(crop); const color = outline ?? theme.colors.text.primary;
  return (
    <div data-face-crop={crop} style={{position: 'absolute', left: box.left, top: box.top, width: box.right - box.left, height: box.bottom - box.top, overflow: 'hidden'}}>
      <div style={{width: '100%', height: '100%', transform: `scale(${scale})`, transformOrigin: `50% ${originY}%`, filter: outlineFilter(color, outlinePx)}}>
        {src ? <img src={src} alt="" style={{width: '100%', height: '100%', objectFit: 'contain', objectPosition: '50% 100%'}} /> : (
          <svg viewBox="0 0 100 125" width="100%" height="100%" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
            <circle cx="50" cy="42" r="24" fill={theme.colors.accent} />
            <path d="M6 125 C6 88 28 74 50 74 C72 74 94 88 94 125 Z" fill={theme.colors.accent} />
          </svg>
        )}
      </div>
    </div>
  );
};

const inkOf = (theme: Theme, s: Slot) => (s.ink === 'onAccent' ? theme.colors.onAccent : s.ink === 'accentText' ? theme.colors.accentText : theme.colors.text.primary);

export interface ThumbLabProps {theme: Theme; pack: ChannelPack; spec: ThumbSpec}
/** 1280x720 thumbnail from a ThumbSpec: named slots from layoutSlots(), theme tokens only, static. */
export const ThumbLab: React.FC<ThumbLabProps> = ({theme, pack, spec}) => {
  const c = theme.colors; const slots = layoutSlots(spec);
  const themed = withAccent(theme, spec.accent);
  return (
    <div style={{position: 'absolute', inset: 0, width: THUMB_W, height: THUMB_H, overflow: 'hidden', background: c.background.base, color: c.text.primary, fontFamily: theme.fonts.body}}>
      <div style={{position: 'absolute', inset: 0, background: `linear-gradient(135deg, ${rgba(themed.colors.accent, 0.16)} 0%, ${rgba(themed.colors.accent, 0)} 55%)`}} />
      {slots.map((s) => {
        const pos = {position: 'absolute' as const, left: s.box.left, top: s.box.top, width: s.box.right - s.box.left, height: s.box.bottom - s.box.top};
        if (s.kind === 'brand') return <div key={s.name} style={{...pos, borderRadius: 16, background: themed.colors.accent, color: themed.colors.onAccent, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: theme.weights.bold, fontSize: 28}}>{pack.monogram.toUpperCase()}</div>;
        if (s.kind === 'face') return <FaceCutout key={s.name} theme={themed} box={s.box} crop={s.crop ?? 'medium'} src={spec.face?.src} />;
        if (s.kind === 'strip') return <div key={s.name} style={{...pos, borderRadius: 28, background: rgba(c.text.primary, 0.08), border: `2px solid ${rgba(c.text.primary, 0.2)}`}} />;
        if (s.kind === 'badge' && s.gl) return <GainLossBadge key={s.name} theme={themed} gl={s.gl} box={s.box} fontPx={s.fontPx ?? 48} />;
        const px = s.fontPx ?? 48;
        return (
          <div key={s.name} data-slot={s.name} {...(s.role ? {'data-kit-role': s.role} : {})} style={{...pos, display: 'flex', flexDirection: 'column', justifyContent: 'center', color: inkOf(themed, s), fontWeight: theme.weights.bold, fontSize: px, lineHeight: 1.05, letterSpacing: `${trackingFor(px, theme.weights.bold)}em`, fontVariantNumeric: s.kind === 'number' ? 'tabular-nums' : undefined, whiteSpace: 'nowrap', textTransform: s.kind === 'number' ? undefined : 'uppercase'}}>
            {(s.lines ?? []).map((l, i) => <div key={i}>{l}</div>)}
          </div>
        );
      })}
    </div>
  );
};
