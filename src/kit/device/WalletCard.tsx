import React from 'react';
import {Glass} from '../glass';
import {rgba} from '../tokens/color';
import {textStyle, unit} from '../tokens';
import {uiMotionStyle, useUIMotion, type UIMotionProps} from '../ui/motion';
import {cardGeometry, formatCardNumber, specularSweep} from './geometry';

export interface WalletCardProps extends UIMotionProps {
  /** Card width in design px (x unit). Default 360. */
  width?: number;
  number?: string;
  holder?: string;
  expires?: string;
  brand?: string;
  /** Seconds the specular sweep starts. Omit for none. */
  sweepAt?: number;
  sweepDuration?: number;
}

/** Credit-card-style glass card: theme-tint gradient, chip, number, specular sweep. */
export const WalletCard: React.FC<WalletCardProps> = ({width = 360, number = '4242424242424242', holder, expires, brand, sweepAt, sweepDuration = 0.9, ...props}) => {
  const {theme, motion} = useUIMotion(props);
  const u = unit(theme);
  const g = cardGeometry(width * u);
  const {colors} = theme;
  const sw = sweepAt === undefined ? undefined : specularSweep(motion.time, sweepAt, sweepDuration);
  const label = {...textStyle(theme, 'caption', {color: 'primary', weight: 'bold'}), fontSize: g.smallSize, position: 'absolute' as const, whiteSpace: 'nowrap' as const};
  return (
    <div className={props.className} style={{position: 'relative', width: g.width, height: g.height, flex: 'none', borderRadius: g.radius, overflow: 'hidden', background: `linear-gradient(135deg, ${colors.tint.a}, ${colors.tint.b} 55%, ${colors.accent})`, ...uiMotionStyle(motion), ...props.style}}>
      <div style={{position: 'absolute', inset: 0, background: rgba(colors.background.deep, 0.62)}} />
      {sw && sw.opacity > 0 && <div style={{position: 'absolute', top: '-20%', bottom: '-20%', left: `${(sw.x - 0.12) * 100}%`, width: '24%', transform: 'skewX(-18deg)', opacity: sw.opacity * 0.55, background: `linear-gradient(90deg, ${rgba(colors.text.primary, 0)}, ${rgba(colors.text.primary, 0.7)}, ${rgba(colors.text.primary, 0)})`}} />}
      <Glass tier="card" theme={theme} radius={g.radius} width={g.width} height={g.height} style={{position: 'absolute', inset: 0}} />
      <div style={{position: 'absolute', left: g.chip.x, top: g.chip.y, width: g.chip.w, height: g.chip.h, borderRadius: g.chip.h * 0.22, background: `linear-gradient(135deg, ${rgba(colors.text.primary, 0.7)}, ${rgba(colors.text.primary, 0.3)})`}} />
      {brand && <div style={{...label, right: g.pad, top: g.pad, color: colors.text.primary}}>{brand}</div>}
      <div style={{...textStyle(theme, 'number', {weight: 'bold'}), position: 'absolute', left: g.pad, top: g.numberY, fontSize: g.numberSize, color: colors.text.primary, letterSpacing: g.numberSize * 0.08, whiteSpace: 'nowrap'}}>{formatCardNumber(number)}</div>
      {holder && <div style={{...label, left: g.pad, top: g.holderY}}>{holder}</div>}
      {expires && <div style={{...label, right: g.pad, top: g.holderY}}>{expires}</div>}
    </div>
  );
};
