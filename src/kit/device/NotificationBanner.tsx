import React from 'react';
import {Glass} from '../glass';
import {textStyle, unit} from '../tokens';
import type {Theme} from '../tokens';
import {useTheme} from '../tokens/ThemeProvider';
import {notificationMotion} from './geometry';

export interface NotificationBannerProps {
  frame: number;
  start: number;
  end?: number;
  /** Position in a stack: delays the spring by index x stagger. Default 0. */
  index?: number;
  stagger?: number;
  app: string;
  title: string;
  body?: string;
  /** Right-aligned time label, e.g. "now". */
  when?: string;
  /** px per design px; default unit(theme). LockScreen passes screen width / 390. */
  scale?: number;
  /** Banner width / height in design px. Default 351 x 78. */
  width?: number;
  height?: number;
  theme?: Theme;
  style?: React.CSSProperties;
}

/** iOS-style notification: glass card with app label, title and body, sliding in on a spring. */
export const NotificationBanner: React.FC<NotificationBannerProps> = ({frame, start, end, index = 0, stagger = 0.18, app, title, body, when, width = 351, height = 78, scale, ...props}) => {
  const ctx = useTheme();
  const theme = props.theme ?? ctx;
  const u = scale ?? unit(theme);
  const m = notificationMotion(frame / theme.canvas.fps, start, index, stagger, theme.motion.spring.SMOOTH, 36 * u, end);
  return (
    <Glass tier="card" theme={theme} radius={22 * u} width={width * u} height={height * u} style={{opacity: m.opacity, transform: `translate3d(0, ${m.y}px, 0) scale(${m.scale})`, boxSizing: 'border-box', padding: `${8 * u}px ${12 * u}px`, overflow: 'hidden', ...props.style}}>
      <div style={{display: 'flex', justifyContent: 'space-between', gap: 8 * u, ...textStyle(theme, 'caption', {color: 'secondary'}), fontSize: 11 * u}}>
        <span>{app}</span>
        {when && <span>{when}</span>}
      </div>
      <div style={{...textStyle(theme, 'caption', {weight: 'bold'}), fontSize: 14 * u, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{title}</div>
      {body && <div style={{...textStyle(theme, 'caption', {color: 'secondary'}), fontSize: 12 * u, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{body}</div>}
    </Glass>
  );
};
