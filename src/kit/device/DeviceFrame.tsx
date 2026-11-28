import React from 'react';
import type {ReactNode} from 'react';
import {rgba} from '../tokens/color';
import {unit} from '../tokens';
import {uiMotionStyle, useUIMotion, type UIMotionProps} from '../ui/motion';
import {deviceGeometry} from './geometry';

export interface DeviceFrameProps extends UIMotionProps {
  /** Device height in design px (x unit). Default 844. */
  height?: number;
  children?: ReactNode;
}

/** iPhone bezel with Dynamic Island and a rounded screen mask; children render inside the screen. */
export const DeviceFrame: React.FC<DeviceFrameProps> = ({height = 844, children, ...props}) => {
  const {theme, motion} = useUIMotion(props);
  const u = unit(theme);
  const g = deviceGeometry(height * u);
  const {colors} = theme;
  return (
    <div
      className={props.className}
      style={{
        position: 'relative',
        width: g.width,
        height: g.height,
        flex: 'none',
        borderRadius: g.outerRadius,
        background: colors.background.deep,
        boxShadow: `0 0 0 ${Math.max(1, u)}px ${rgba(colors.text.primary, 0.28)}, ${theme.glass.sheet.shadowWide.y * u}px ${theme.glass.sheet.shadowWide.blur * u}px ${rgba(colors.background.deep, 0.5)}`,
        ...uiMotionStyle(motion),
        ...props.style,
      }}
    >
      <div style={{position: 'absolute', left: g.screen.x, top: g.screen.y, width: g.screen.w, height: g.screen.h, borderRadius: g.screenRadius, overflow: 'hidden', background: `linear-gradient(180deg, ${colors.background.lift}, ${colors.background.base})`}}>
        {children}
      </div>
      <div style={{position: 'absolute', left: g.island.x, top: g.island.y, width: g.island.w, height: g.island.h, borderRadius: g.island.r, background: colors.background.deep}} />
    </div>
  );
};
