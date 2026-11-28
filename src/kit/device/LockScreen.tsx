import React from 'react';
import {NotificationBanner} from './NotificationBanner';
import {lockScreenLayout, notificationSlotY} from './geometry';
import {textStyle} from '../tokens';
import type {Theme} from '../tokens';
import {useTheme} from '../tokens/ThemeProvider';

export interface LockNotification {
  app: string;
  title: string;
  body?: string;
  when?: string;
}

export interface LockScreenProps {
  frame: number;
  /** Seconds the first notification slides in. */
  start: number;
  /** Screen size in px (as drawn); normally the DeviceFrame screen. */
  width: number;
  height: number;
  time: string;
  date: string;
  notifications?: readonly LockNotification[];
  stagger?: number;
  end?: number;
  theme?: Theme;
}

/** Lock-screen content: date, big time and a notification stack that slides in on a spring. */
export const LockScreen: React.FC<LockScreenProps> = ({frame, start, width, height, time, date, notifications = [], stagger = 0.18, end, ...props}) => {
  const ctx = useTheme();
  const theme = props.theme ?? ctx;
  const L = lockScreenLayout(width, height);
  const u = width / 390;
  return (
    <div style={{position: 'absolute', inset: 0, color: theme.colors.text.primary}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: L.dateY, textAlign: 'center', ...textStyle(theme, 'caption', {color: 'secondary', weight: 'bold'}), fontSize: L.dateSize}}>{date}</div>
      <div style={{position: 'absolute', left: 0, right: 0, top: L.timeY, textAlign: 'center', ...textStyle(theme, 'display', {weight: 'bold'}), fontSize: L.timeSize, lineHeight: 1}}>{time}</div>
      {notifications.map((n, i) => (
        <div key={`${n.app}-${i}`} style={{position: 'absolute', left: L.bannerX, top: notificationSlotY(L, i)}}>
          <NotificationBanner frame={frame} start={start} end={end} index={i} stagger={stagger} theme={theme} scale={u} app={n.app} title={n.title} body={n.body} when={n.when} />
        </div>
      ))}
    </div>
  );
};
