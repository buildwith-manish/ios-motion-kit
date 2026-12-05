import React from 'react';
import {AppScreen, LockScreen, WalletCard, DeviceFrame, CARD_ASPECT, deviceGeometry, deviceSceneLayout, fitDevice} from '../device';
import {safeRect, textStyle, unit} from '../tokens';
import type {Theme} from '../tokens';
import {uiMotionAt, uiMotionStyle} from '../ui/motion';
import type {DeviceSceneData} from './types';

export interface DeviceSceneProps {
  frame: number;
  /** Scene start in seconds. */
  start: number;
  theme: Theme;
  scene: DeviceSceneData;
}

/** Object-centred scene: a phone lock screen or a wallet card beside (landscape) or above (vertical) the headline. */
export const DeviceScene: React.FC<DeviceSceneProps> = ({frame, start, theme, scene}) => {
  const safe = safeRect(theme, 'title');
  const u = unit(theme);
  const L = deviceSceneLayout(safe.width, safe.height);
  const text = uiMotionAt(frame, theme.canvas.fps, start + 0.25, undefined, theme.motion.spring.SMOOTH);
  const object = scene.object ?? 'lockScreen';
  const fit = fitDevice(L.object.w, L.object.h);
  const cardW = Math.min(L.object.w, L.object.h * CARD_ASPECT * 1.1);
  const screen = deviceGeometry(fit.height).screen;
  return (
    <div style={{position: 'absolute', left: safe.left, top: safe.top, width: safe.width, height: safe.height, boxSizing: 'border-box', color: theme.colors.text.primary}}>
      <div style={{position: 'absolute', left: L.object.x, top: L.object.y, width: L.object.w, height: L.object.h, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        {object === 'walletCard' ? (
          <WalletCard frame={frame} start={start + 0.1} sweepAt={start + 0.9} theme={theme} width={cardW / u} number={scene.card?.number} holder={scene.card?.holder} expires={scene.card?.expires} brand={scene.card?.brand} />
        ) : (
          <DeviceFrame frame={frame} start={start + 0.1} theme={theme} height={fit.height / u}>
            {object === 'appScreen' ? (
              <AppScreen
                frame={frame}
                width={screen.w}
                height={screen.h}
                title={scene.title}
                fields={(scene.fields ?? []).map((field) => ({...field, at: start + field.at}))}
                result={scene.result ? {...scene.result, at: start + scene.result.at} : {label: '', value: 0, at: start}}
                capture={scene.capture}
                theme={theme}
              />
            ) : (
              <LockScreen frame={frame} start={start + 0.9} theme={theme} width={screen.w} height={screen.h} time={scene.time ?? '9:41'} date={scene.date ?? 'Sunday, November 29'} notifications={scene.notifications} />
            )}
          </DeviceFrame>
        )}
      </div>
      <div style={{position: 'absolute', left: L.text.x, top: L.text.y, width: L.text.w, height: L.text.h, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: L.landscape ? 'flex-start' : 'center', gap: 16 * u, textAlign: L.landscape ? 'left' : 'center', ...uiMotionStyle(text)}}>
        {scene.eyebrow && <div style={{...textStyle(theme, 'caption', {color: 'accent', weight: 'bold'}), letterSpacing: '0.12em', textTransform: 'uppercase'}}>{scene.eyebrow}</div>}
        {object === 'appScreen' && !scene.capture ? null : <div style={{...textStyle(theme, 'title', {weight: 'bold'}), lineHeight: 1.06}}>{scene.title}</div>}
        {scene.body && <div style={{...textStyle(theme, 'body', {color: 'secondary'}), lineHeight: 1.45}}>{scene.body}</div>}
      </div>
    </div>
  );
};
