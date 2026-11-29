import React from 'react';
import {Composition, useCurrentFrame} from 'remotion';
import {CANVAS, createTheme} from '../tokens';
import type {Canvas} from '../tokens/types';
import {SceneSequence} from './SceneSequence';
import {sceneSequenceFrames} from './sequence';
import type {SceneDefinition} from './types';

const days = Array.from({length: 112}, (_, i) => {
  const date = new Date(Date.UTC(2026, 0, 5 + i)).toISOString().slice(0, 10);
  const v = (i * 37) % 11;
  return {date, value: i % 9 === 4 ? null : v > 8 ? 0 : v};
});
const spend = [212, 340, 405, 288, 515, 377, 262, 468, 301, 355, 420, 243, 390, 333, 281, 447, 316, 372, 259, 404, 298, 351, 275, 436, 322, 365, 249, 411, 288, 380];

/** One chartHeadline scene per extra chart kind (sample data, fictional names). Skins vary so every skin shows up. */
export const CHART_MORE_DEMO_SCENES: readonly SceneDefinition[] = [
  {id: 'lollipop', type: 'chartHeadline', duration: 4.5, title: 'Rent leads every other cost', chart: {kind: 'lollipop', format: 'usd', data: [{label: 'Rent', value: 1800}, {label: 'Food', value: 900}, {label: 'Transit', value: 640}, {label: 'Care', value: 520}, {label: 'Fun', value: 310}]}, emphasis: {steps: [{at: 1.8, focus: 'Rent', label: 'Rent: $1,800'}]}, source: 'Source: Sample data'},
  {id: 'dumbbell', type: 'chartHeadline', duration: 4.5, skin: 'flat', title: 'Three of four cities got pricier', chart: {kind: 'dumbbell', format: 'usd', fromLabel: '2023', toLabel: '2025', items: [{label: 'Austin', from: 1450, to: 1900}, {label: 'Denver', from: 1600, to: 1850}, {label: 'Chicago', from: 1500, to: 1620}, {label: 'Memphis', from: 1100, to: 1040}]}, emphasis: {steps: [{at: 1.8, focus: 'Austin'}, {at: 3, focus: 'Memphis', label: 'Memphis fell'}]}, source: 'Source: Sample data'},
  {id: 'bump', type: 'chartHeadline', duration: 4.5, skin: 'outline', title: 'Index funds took the lead in 2025', chart: {kind: 'bump', x: [2022, 2023, 2024, 2025], series: [{name: 'Index', values: [3, 5, 7, 9]}, {name: 'Bonds', values: [4, 6, 4, 5]}, {name: 'Cash', values: [9, 4, 3, 2]}, {name: 'Gold', values: [5, 3, 6, 4]}, {name: 'Real estate', values: [6, 7, 5, 3]}]}, emphasis: {steps: [{at: 1.8, focus: 'Index', label: 'Index: rank 1 in 2025'}]}, source: 'Source: Sample data'},
  {id: 'treemap', type: 'chartHeadline', duration: 4.5, skin: 'gradient', title: 'Housing and food are half the budget', chart: {kind: 'treemap', format: 'usd', data: [{label: 'Housing', value: 1800}, {label: 'Food', value: 900}, {label: 'Transport', value: 640}, {label: 'Care', value: 520}, {label: 'Savings', value: 480}, {label: 'Fun', value: 310}, {label: 'Other', value: 150}]}, emphasis: {steps: [{at: 1.8, focus: ['Housing', 'Food'], label: 'Half of spending'}]}, source: 'Source: Sample data'},
  {id: 'calendar', type: 'chartHeadline', duration: 4.5, skin: 'minimal', title: 'Spending clusters on Fridays', chart: {kind: 'calendar', days}, emphasis: {steps: [{at: 1.8, focus: {range: [0, 27]}, label: 'First four weeks'}]}, source: 'Source: Sample data'},
  {id: 'gauge', type: 'chartHeadline', duration: 4.5, title: 'Emergency fund: 68% of the goal', chart: {kind: 'gauge', label: 'Emergency fund', value: 6800, min: 0, max: 10000, target: 7500, format: 'usd'}, emphasis: {steps: [{at: 1.8, focus: 'Emergency fund', label: '$3,200 to go'}]}, source: 'Source: Sample data'},
  {id: 'flow', type: 'chartHeadline', duration: 4.5, skin: 'flat', title: 'Where a $4,200 paycheck goes', chart: {kind: 'flow', source: 'Paycheck', format: 'usd', items: [{label: 'Rent', value: 1500}, {label: 'Tax', value: 900}, {label: 'Food', value: 600}, {label: 'Savings', value: 700}, {label: 'Other', value: 500}]}, emphasis: {steps: [{at: 1.8, focus: 'Savings', label: '1 in 6 dollars saved'}]}, source: 'Source: Sample data'},
  {id: 'histogram', type: 'chartHeadline', duration: 4.5, skin: 'gradient', title: 'Most months land between $280 and $420', chart: {kind: 'histogram', values: spend, bins: 8, format: 'usd'}, emphasis: {steps: [{at: 1.8, focus: {range: [2, 4]}, label: 'The typical month'}]}, source: 'Source: Sample data'},
  {id: 'bullet', type: 'chartHeadline', duration: 4.5, skin: 'outline', title: 'Only savings beat the target', chart: {kind: 'bullet', format: 'usd', items: [{label: 'Savings', value: 700, target: 600, ranges: [400, 600, 900]}, {label: 'Food', value: 640, target: 500, ranges: [300, 500, 800]}, {label: 'Fun', value: 310, target: 250, ranges: [150, 250, 400]}]}, emphasis: {steps: [{at: 1.8, focus: 'Savings', label: '$100 ahead'}]}, source: 'Source: Sample data'},
  {id: 'scatter', type: 'chartHeadline', duration: 4.5, title: 'Bigger plans rarely cost more per month', chart: {kind: 'scatter', xLabel: 'Plan size (GB)', yLabel: 'Monthly cost', format: 'usd', xFormat: 'int', items: [{label: 'Aster', x: 5, y: 25, size: 4}, {label: 'Birch', x: 10, y: 30, size: 6}, {label: 'Cedar', x: 20, y: 35, size: 9}, {label: 'Dune', x: 20, y: 48, size: 3}, {label: 'Elm', x: 50, y: 42, size: 8}, {label: 'Fern', x: 100, y: 55, size: 5}, {label: 'Gale', x: 12, y: 29, size: 2}, {label: 'Heath', x: 11, y: 33, size: 2}]}, emphasis: {steps: [{at: 1.8, focus: 'Elm', label: 'Elm: 50 GB for $42'}]}, source: 'Source: Sample data'},
] as const;

export const CHART_MORE_DEMO_FRAMES = sceneSequenceFrames(CHART_MORE_DEMO_SCENES, CANVAS.landscape30.fps);

const Frame: React.FC<{canvas: Canvas}> = ({canvas}) => {
  const frame = useCurrentFrame();
  const theme = createTheme({canvas});
  return <SceneSequence frame={frame} theme={theme} scenes={CHART_MORE_DEMO_SCENES} atmosphere="deep-ocean" finish="light" />;
};

export const KitChartMoreCompositions: React.FC = () => (
  <>
    <Composition id="Kit-ChartMore-Demo" component={Frame} defaultProps={{canvas: CANVAS.landscape30}} durationInFrames={CHART_MORE_DEMO_FRAMES} width={CANVAS.landscape30.width} height={CANVAS.landscape30.height} fps={CANVAS.landscape30.fps} />
    <Composition id="Kit-ChartMore-Demo-Vertical" component={Frame} defaultProps={{canvas: CANVAS.vertical30}} durationInFrames={CHART_MORE_DEMO_FRAMES} width={CANVAS.vertical30.width} height={CANVAS.vertical30.height} fps={CANVAS.vertical30.fps} />
  </>
);
