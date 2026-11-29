/** Kit-Layout-Demo[-Vertical|-Square]: the same scene content in each layout variant; unsupported combinations fall back to default. */
import React from 'react';
import {useCurrentFrame} from 'remotion';
import {SceneSequence} from '../scenes/SceneSequence';
import {sceneSequenceFrames} from '../scenes/sequence';
import type {SceneDefinition} from '../scenes/types';
import {STYLE_PACKS, themeFromPack} from '../styles';
import type {Canvas} from '../tokens';
import {formatOfCanvas} from './geometry';
import type {LayoutName} from './types';

const BEAT = 2.4;
const ROWS = [
  {id: 'home', label: 'Housing', value: 1800, prefix: '$'},
  {id: 'food', label: 'Food', value: 560, prefix: '$'},
  {id: 'care', label: 'Family care', value: 420, prefix: '$'},
];
const base = {duration: BEAT, transition: false} as const;

/** One scene per layout, in a fixed order, so every format shows the same story. */
export const layoutDemoScenes = (): SceneDefinition[] => {
  const stat = (layout: LayoutName): SceneDefinition => ({...base, id: `stat-${layout}`, type: 'stat', layout, label: `Stat, ${layout}`, value: 3250, prefix: '$', delta: 'Same data, different frame'});
  const rank = (layout: LayoutName): SceneDefinition => ({...base, id: `ranking-${layout}`, type: 'ranking', layout, title: `Ranking, ${layout}`, highlight: 'home', data: [{at: 0.3, rows: ROWS}]});
  return [
    stat('default'), stat('hero'), stat('split'), stat('fullBleed'), stat('stack'), stat('sidebar'),
    {...base, id: 'hook-fullBleed', type: 'hook', layout: 'fullBleed', eyebrow: 'Layouts', title: 'One story, five frames', body: 'Slots keep the iOS look the same in every layout.'},
    rank('sidebar'), rank('stack'),
    {...base, id: 'comparison-stack', type: 'comparison', layout: 'stack', title: 'A small change adds up', left: {label: 'Before', value: 240}, right: {label: 'After', value: 315}, prefix: '$', suffix: '/mo'},
    {...base, id: 'needed-stack', type: 'neededVsEarned', layout: 'stack', title: 'Keep the goal in view', data: {needed: {label: 'Target', value: 4200}, earned: {label: 'Plan', value: 3650}, prefix: '$', shortfallLabel: '$550 to go'}},
  ];
};

export const layoutDemoFrames = (fps: number): number => sceneSequenceFrames(layoutDemoScenes(), fps);

export const LayoutDemoScene: React.FC<{canvas: Canvas}> = ({canvas}) => {
  const frame = useCurrentFrame();
  const theme = React.useMemo(() => themeFromPack(STYLE_PACKS.systemDark, 'dark', {}, canvas), [canvas]);
  return <SceneSequence frame={frame} theme={theme} scenes={layoutDemoScenes()} atmosphere="graphite" key={formatOfCanvas(canvas)} />;
};
