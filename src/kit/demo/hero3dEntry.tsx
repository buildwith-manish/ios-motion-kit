/** Separate entry for Kit-Hero3D-Demo (270 frames at 30 fps: card, coin, bar stack, 3 s each), so other demos and baselines stay untouched. */
import React from 'react';
import {AbsoluteFill, Composition, registerRoot, useCurrentFrame} from 'remotion';
import {withKitFonts} from '../tokens/FontGate';
import {CANVAS, createTheme, rgba, textStyle, ThemeProvider, useTheme, type ThemeName} from '../tokens';
import {Hero3D, type HeroObject} from '../hero3d';

const CANVAS_HERO = {...CANVAS.landscape60, width: 1280, height: 720, fps: 30};
const BEATS: {object: HeroObject; label: string}[] = [{object: 'card', label: 'Card'}, {object: 'coin', label: 'Coin'}, {object: 'barStack', label: 'Bar stack'}];
const BEAT_FRAMES = 90;

const Scene: React.FC<{real3d: boolean}> = ({real3d}) => {
  const theme = useTheme();
  const frame = useCurrentFrame();
  const i = Math.min(BEATS.length - 1, Math.floor(frame / BEAT_FRAMES));
  const {object, label} = BEATS[i];
  const {width, height} = theme.canvas;
  return (
    <AbsoluteFill style={{background: theme.colors.background.base}}>
      <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 45%, ${rgba(theme.colors.background.lift, 0.6)} 0%, ${rgba(theme.colors.background.lift, 0)} 65%)`}} />
      <Hero3D key={object} object={object} frame={frame} start={i * BEAT_FRAMES} real3d={real3d} />
      <div style={{position: 'absolute', left: 0, width, top: height * 0.1, textAlign: 'center', ...textStyle(theme, 'caption', {color: 'accent'}), letterSpacing: '0.18em', textTransform: 'uppercase'}}>{label}</div>
    </AbsoluteFill>
  );
};

const Demo: React.FC<{theme: ThemeName; real3d: boolean}> = ({theme, real3d}) => (
  <ThemeProvider theme={createTheme({canvas: CANVAS_HERO}, theme)}>
    <Scene real3d={real3d} />
  </ThemeProvider>
);

registerRoot(withKitFonts(() => (
  <Composition id="Kit-Hero3D-Demo" component={Demo} durationInFrames={BEATS.length * BEAT_FRAMES} width={CANVAS_HERO.width} height={CANVAS_HERO.height} fps={CANVAS_HERO.fps} defaultProps={{theme: 'midnight' as ThemeName, real3d: true}} />
)));
