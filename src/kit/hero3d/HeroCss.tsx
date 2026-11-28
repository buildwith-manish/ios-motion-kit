import React from 'react';
import {Tilt3D} from '../camera/Tilt3D';
import {rgba, useTheme} from '../tokens';
import {barGrow, barHeights, type HeroObject} from './pure';

/** CSS Tilt3D version of the hero objects (no three, no WebGL). Same props as the 3D path. */
export const HeroCss: React.FC<{object: HeroObject; frame: number; azimuthDeg: number; values: number[]; start?: number}> = ({object, frame, azimuthDeg, values, start = 0}) => {
  const theme = useTheme();
  const {width, height} = theme.canvas;
  const u = height / 720;
  const c = theme.colors;
  const rotateY = Math.max(-25, Math.min(25, azimuthDeg));
  const base: React.CSSProperties = {position: 'absolute', left: 0, top: 0, width, height, display: 'flex', alignItems: 'center', justifyContent: 'center'};
  const shadow = `0 ${30 * u}px ${60 * u}px ${rgba(c.background.deep, 0.7)}`;
  let body: React.ReactNode;
  if (object === 'card') {
    const w = 520 * u, h = 320 * u;
    body = (
      <div style={{width: w, height: h, borderRadius: 32 * u, background: `linear-gradient(135deg, ${c.background.lift}, ${c.background.deep})`, border: `${2 * u}px solid ${rgba(c.text.primary, 0.22)}`, boxShadow: shadow, position: 'relative'}}>
        <div style={{position: 'absolute', left: 36 * u, top: 40 * u, width: 90 * u, height: 12 * u, borderRadius: 6 * u, background: c.accent}} />
        <div style={{position: 'absolute', inset: 0, borderRadius: 32 * u, background: `linear-gradient(115deg, ${rgba(c.text.primary, 0.18)} 0%, ${rgba(c.text.primary, 0)} 40%)`}} />
      </div>
    );
  } else if (object === 'coin') {
    const d = 380 * u;
    body = (
      <div style={{width: d, height: d, borderRadius: '50%', background: `radial-gradient(circle at 35% 30%, ${rgba(c.text.primary, 0.55)}, ${c.accent} 45%, ${c.background.deep} 100%)`, boxShadow: shadow, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        <div style={{width: d * 0.72, height: d * 0.72, borderRadius: '50%', border: `${10 * u}px solid ${rgba(c.text.primary, 0.35)}`, boxSizing: 'border-box'}} />
      </div>
    );
  } else {
    const hs = barHeights(values, 320 * u, 24 * u);
    body = (
      <div style={{display: 'flex', alignItems: 'flex-end', gap: 22 * u, height: 340 * u}}>
        {hs.map((h, i) => (
          <div key={i} style={{width: 70 * u, height: h * barGrow(frame, i, start), borderRadius: 16 * u, background: `linear-gradient(180deg, ${i === hs.length - 1 ? c.accent : c.background.lift}, ${c.background.deep})`, border: `${2 * u}px solid ${rgba(c.text.primary, 0.2)}`, boxShadow: shadow}} />
        ))}
      </div>
    );
  }
  return (
    <div style={base}>
      <Tilt3D rotateX={4} rotateY={rotateY} maxTilt={25}>{body}</Tilt3D>
    </div>
  );
};
