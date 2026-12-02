import React from 'react';
import {AbsoluteFill, Sequence} from 'remotion';
import {Glass} from '../glass';
import {heartbeatAt, idleDriftAt, microEventAt, phaseOffset} from '../motion';
import {createTheme, safeRect, space, textStyle, ThemeProvider, unit} from '../tokens';
import {safeText} from '../tokens/contrast';
import type {Canvas, Theme} from '../tokens/types';
import {GLASS_BACKDROPS_SLOT, GlassOverChart, GlassOverMap} from './GlassBackdropsDemo';

/** Loop periods in play (seconds). Every one divides the loop length, so the loop scene repeats with no seam. */
export const GLASS_LOOP_PERIODS = {drift: 10, heartbeat: 2, micro: 2.5, shimmer: 5} as const;
export const GLASS_LOOP_SCENE_SECONDS = 10;
export const GLASS_LOOP_ITEMS = 6;
/** Seconds: map, chart, then the looping scene. */
export const GLASS_LOOP_DEMO_SECONDS = GLASS_BACKDROPS_SLOT * 2 + GLASS_LOOP_SCENE_SECONDS;

/** Animation state of item `i` at `time` seconds: the numbers that drive the render, so a seam check sees what the eye sees. */
export const glassLoopItemState = (time: number, i: number, count: number = GLASS_LOOP_ITEMS): number[] => [
  idleDriftAt(time, i, GLASS_LOOP_PERIODS.drift, count),
  heartbeatAt(time, i, GLASS_LOOP_PERIODS.heartbeat, 0.015, count),
  microEventAt(time, i, GLASS_LOOP_PERIODS.micro, 0.3, count),
];

/** State vector of the whole loop scene at a loop-local frame (for loopSeam). */
export const glassLoopSceneState = (frame: number, fps: number, count: number = GLASS_LOOP_ITEMS): number[] =>
  Array.from({length: count}, (_, i) => glassLoopItemState(frame / fps, i, count)).flat();

/** Tiles in a staggered grid; each drifts, breathes, pulses and shimmers on its own phase. `frame` is loop-local. */
export const GlassLoopScene: React.FC<{theme: Theme; frame: number}> = ({theme, frame}) => {
  const u = unit(theme);
  const t = frame / theme.canvas.fps;
  const portrait = theme.canvas.height > theme.canvas.width;
  const safe = safeRect(theme, 'title');
  const gap = space(theme, 6);
  const cols = portrait ? 2 : 3;
  const rows = GLASS_LOOP_ITEMS / cols;
  const w = (safe.width - gap * (cols - 1)) / cols;
  const h = Math.min(260 * u, (safe.height - gap * (rows - 1)) / rows);
  return (
    <AbsoluteFill style={{background: theme.colors.background.base}}>
      {Array.from({length: GLASS_LOOP_ITEMS}, (_, i) => {
        const [drift, beat, pulse] = glassLoopItemState(t, i);
        const col = i % cols, row = Math.floor(i / cols);
        const x = safe.left + col * (w + gap), y = safe.top + (safe.height - (rows * h + (rows - 1) * gap)) / 2 + row * (h + gap);
        return (
          <Glass key={i} tier={i % 2 ? 'card' : 'sheet'} width={w} height={h} frame={frame}
            shimmerEvery={GLASS_LOOP_PERIODS.shimmer} shimmerPhase={phaseOffset(i, GLASS_LOOP_PERIODS.shimmer, GLASS_LOOP_ITEMS)}
            style={{position: 'absolute', left: x, top: y + drift * 14 * u, transform: `scale(${beat})`, boxSizing: 'border-box', padding: space(theme, 6), display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: space(theme, 2), boxShadow: `0 0 ${pulse * 40 * u}px rgba(255,255,255,${pulse * 0.25})`}}>
            <div style={{...textStyle(theme, 'caption', {weight: 'bold'}), color: safeText(theme, 'secondary', i % 2 ? 'card' : 'sheet')}}>Loop {i + 1}</div>
            <div style={{...textStyle(theme, 'body'), color: safeText(theme, 'primary', i % 2 ? 'card' : 'sheet')}}>Own phase, same period</div>
          </Glass>
        );
      })}
    </AbsoluteFill>
  );
};

/** Pure view: map, chart, then the loop scene. `frame` is the composition frame. */
export const GlassLoopView: React.FC<{frame: number; canvas: Canvas}> = ({frame, canvas}) => {
  const theme = createTheme({canvas});
  const slot = GLASS_BACKDROPS_SLOT * canvas.fps;
  const loopFrom = slot * 2;
  return (
    <ThemeProvider theme={theme}>
      <Sequence from={0} durationInFrames={slot}><GlassOverMap theme={theme} frame={frame} /></Sequence>
      <Sequence from={slot} durationInFrames={slot}><GlassOverChart theme={theme} frame={frame - slot} /></Sequence>
      <Sequence from={loopFrom} durationInFrames={GLASS_LOOP_SCENE_SECONDS * canvas.fps}><GlassLoopScene theme={theme} frame={frame - loopFrom} /></Sequence>
    </ThemeProvider>
  );
};
