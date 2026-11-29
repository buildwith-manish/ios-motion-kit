/** Kit-Style-Demo[-Vertical]: six style packs (dark and light, tinted, money), each with the same layout so only the pack changes. 60 frames per pack at 30 fps. */
import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {Glass} from '../glass';
import {Delta} from '../dataviz/Delta';
import {textStyle, ThemeProvider, unit, useTheme, type Canvas} from '../tokens';
import {STYLE_PACKS} from './packs';
import {styleOf} from './api';
import {themeFromPack} from './build';
import type {Appearance} from './types';

export const STYLE_DEMO_BEAT = 60;
export const STYLE_DEMO_SCENES: {pack: string; appearance: Appearance; title: string}[] = [
  {pack: 'systemDark', appearance: 'dark', title: 'System dark'},
  {pack: 'systemLight', appearance: 'light', title: 'System light'},
  {pack: 'systemDarkIndigo', appearance: 'dark', title: 'Dark, indigo tint'},
  {pack: 'systemLightTeal', appearance: 'light', title: 'Light, teal tint'},
  {pack: 'money', appearance: 'dark', title: 'Money, dark'},
  {pack: 'money', appearance: 'light', title: 'Money, light'},
];

const Card: React.FC<{frame: number}> = ({frame}) => {
  const theme = useTheme();
  const u = unit(theme), s = styleOf(theme);
  const fade = interpolate(frame, [0, theme.motion.duration.base * theme.canvas.fps], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <Glass tier={s.glassTier} frame={frame} radius={36 * u} style={{boxSizing: 'border-box', padding: 48 * u, display: 'flex', flexDirection: 'column', gap: 28 * u, opacity: fade, width: Math.min(theme.canvas.width * 0.8, 1100 * u)}}>
      <div style={textStyle(theme, 'body', {color: 'secondary'})}>Monthly change</div>
      <div style={textStyle(theme, 'number', {color: 'primary', tabular: true})}>$48,250</div>
      <div style={{display: 'flex', gap: 24 * u, flexWrap: 'wrap'}}>
        <Delta frame={frame} start={0.2} data={{value: 12.4}} showSign />
        <Delta frame={frame} start={0.3} data={{value: -3.1}} showSign />
      </div>
      <div style={{alignSelf: 'flex-start', padding: `${14 * u}px ${32 * u}px`, borderRadius: theme.radius.pill, background: theme.colors.accent, color: theme.colors.onAccent, ...textStyle(theme, 'body', {color: theme.colors.onAccent, weight: 'bold'})}}>Accent action</div>
    </Glass>
  );
};

const PackScene: React.FC<{pack: string; appearance: Appearance; title: string; canvas: Canvas}> = ({pack, appearance, title, canvas}) => {
  const frame = useCurrentFrame();
  const theme = React.useMemo(() => themeFromPack(STYLE_PACKS[pack], appearance, {}, canvas), [pack, appearance, canvas]);
  const u = unit(theme);
  return (
    <ThemeProvider theme={theme}>
      <AbsoluteFill style={{background: `linear-gradient(180deg, ${theme.colors.background.base}, ${theme.colors.background.deep})`, alignItems: 'center', justifyContent: 'center', gap: 40 * u, flexDirection: 'column'}}>
        <div style={textStyle(theme, 'title', {color: 'primary'})}>{title}</div>
        <Card frame={frame} />
      </AbsoluteFill>
    </ThemeProvider>
  );
};

/** One pack per beat; `canvas` fixes the size so the demo works at any shape. */
export const StyleDemoScene: React.FC<{canvas: Canvas}> = ({canvas}) => {
  const frame = useCurrentFrame();
  const i = Math.min(STYLE_DEMO_SCENES.length - 1, Math.floor(frame / STYLE_DEMO_BEAT));
  const s = STYLE_DEMO_SCENES[i];
  return <PackScene key={i} pack={s.pack} appearance={s.appearance} title={s.title} canvas={canvas} />;
};
