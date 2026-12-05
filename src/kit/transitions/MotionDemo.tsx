/** Kit-Motion-Demo[-Vertical]: the four new transitions, the three camera moves and the calm tier. Kit-Motion-Number[-Vertical]: numberMorph with a counting shared figure. */
import React from 'react';
import {useCurrentFrame} from 'remotion';
import {SceneSequence} from '../scenes/SceneSequence';
import {sceneSequenceFrames} from '../scenes/sequence';
import type {SceneDefinition} from '../scenes/types';
import {STYLE_PACKS, themeFromPack} from '../styles';
import {textStyle, unit, type Canvas, type Theme} from '../tokens';
import {ThemeProvider} from '../tokens/ThemeProvider';
import {MatchedElement} from './Matched';
import {TransitionScene} from './TransitionScene';

const BEAT = 3.2;
const FADE = 0.8;

/** Seven scenes: each one names its outgoing transition and (some) a camera move, as plain JSON would. */
export const motionDemoScenes = (): SceneDefinition[] => [
  {id: 'push', type: 'hook', duration: BEAT, transition: 'fadeThroughColor', cameraMove: 'slowPush', eyebrow: 'Camera: slowPush', title: 'Fade through color', body: 'Calm. A quiet breath between chapters.'},
  {id: 'drift', type: 'stat', duration: BEAT, transition: 'cardFlip', cameraMove: 'parallaxDrift', label: 'Camera: parallaxDrift', value: 3250, prefix: '$', delta: 'Next: card flip'},
  {id: 'rack', type: 'stat', duration: BEAT, transition: 'slideParallax', cameraMove: 'rackFocus', label: 'Camera: rackFocus', value: 4180, prefix: '$', delta: 'Next: slide with parallax'},
  {id: 'calm', type: 'comparison', duration: BEAT, transition: {kind: 'slideParallax'}, motionTier: 'calm', title: 'Calm tier: less travel, same story', left: {label: 'Before', value: 240}, right: {label: 'After', value: 315}, prefix: '$', suffix: '/mo'},
  {id: 'rank', type: 'ranking', duration: BEAT, transition: 'numberMorph', title: 'Next: number morph', highlight: 'home', data: [{at: 0.3, rows: [{id: 'home', label: 'Housing', value: 1800, prefix: '$'}, {id: 'food', label: 'Food', value: 560, prefix: '$'}, {id: 'care', label: 'Family care', value: 420, prefix: '$'}]}]},
  {id: 'end', type: 'takeaway', duration: BEAT, eyebrow: 'Motion pack', title: 'One look, four personalities', body: 'Each pack picks a default; any scene can override it.'},
  {id: 'impact', type: 'stat', duration: BEAT, transition: 'fadeThroughColor', label: 'Impact beat', value: 428, delta: 'A restrained hit on the beat', impactAt: 0.9},
];

/** Seconds from the sequence start to the middle of each scene's clear window (no transition running). */
export const motionDemoTimes = (): number[] => motionDemoScenes().map((_, i) => +(i * (BEAT - FADE) + 1.9).toFixed(1));

export const motionDemoFrames = (fps: number): number => sceneSequenceFrames(motionDemoScenes(), fps, {transitionDuration: FADE});

export const MotionDemoScene: React.FC<{canvas: Canvas}> = ({canvas}) => {
  const frame = useCurrentFrame();
  const theme = React.useMemo(() => themeFromPack(STYLE_PACKS.systemDark, 'dark', {}, canvas), [canvas]);
  return <SceneSequence frame={frame} theme={theme} scenes={motionDemoScenes()} atmosphere="graphite" transitionDuration={FADE} />;
};

const FIGURE_A = 1240;
const FIGURE_B = 3680;
const NUMBER_START = 0.5;
const NUMBER_DURATION = 1.4;
export const NUMBER_DEMO_SECONDS = 2.8;

const money = (v: number): string => `$${Math.round(v).toLocaleString('en-US')}`;

const NumberScene: React.FC<{theme: Theme; label: string; value: number; big: boolean}> = ({theme, label, value, big}) => {
  const {width, height} = theme.canvas;
  const u = unit(theme);
  const w = width * (big ? 0.7 : 0.5);
  const h = u * (big ? 220 : 150);
  const rect = {x: (width - w) / 2, y: height * (big ? 0.42 : 0.36), width: w, height: h};
  return (
    <div style={{position: 'absolute', inset: 0, background: theme.colors.background.base}}>
      <div style={{position: 'absolute', left: rect.x, top: height * 0.2, width: rect.width, textAlign: 'center', ...textStyle(theme, 'title', {color: 'secondary'})}}>{label}</div>
      <MatchedElement id="figure" rect={rect} number={{value, render: (v) => <div data-kit-role="hero" style={{width: rect.width, height: rect.height, display: 'flex', alignItems: 'center', justifyContent: 'center', ...textStyle(theme, 'number', {scale: big ? 1.6 : 1.2})}}>{money(v)}</div>}}>
        <div data-kit-role="hero" style={{width: rect.width, height: rect.height, display: 'flex', alignItems: 'center', justifyContent: 'center', ...textStyle(theme, 'number', {scale: big ? 1.6 : 1.2})}}>{money(value)}</div>
      </MatchedElement>
    </div>
  );
};

/** One shared figure counts from one number to the next while the scenes roll past each other. */
export const NumberMorphDemoScene: React.FC<{canvas: Canvas}> = ({canvas}) => {
  const frame = useCurrentFrame();
  const theme = React.useMemo(() => themeFromPack(STYLE_PACKS.systemDark, 'dark', {}, canvas), [canvas]);
  return (
    <ThemeProvider theme={theme}>
      <TransitionScene
        frame={frame} theme={theme} kind="numberMorph" start={NUMBER_START} duration={NUMBER_DURATION}
        outgoing={<NumberScene theme={theme} label="Monthly spend, before" value={FIGURE_A} big={false} />}
        incoming={<NumberScene theme={theme} label="Monthly spend, after" value={FIGURE_B} big />}
      />
    </ThemeProvider>
  );
};
