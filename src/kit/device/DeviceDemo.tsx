import React from 'react';
import {Composition, useCurrentFrame} from 'remotion';
import {SceneSequence} from '../scenes/SceneSequence';
import {sceneSequenceFrames} from '../scenes/sequence';
import type {SceneDefinition} from '../scenes/types';
import {CANVAS, createTheme} from '../tokens';
import type {Canvas} from '../tokens/types';

export const DEVICE_DEMO_SCENES: readonly SceneDefinition[] = [
  {
    id: 'lock',
    type: 'device',
    duration: 5,
    eyebrow: 'Lock screen',
    title: 'Alerts that arrive on time',
    body: 'Notifications slide in on a spring.',
    notifications: [
      {app: 'Budget', title: 'Rent is due Friday', body: '$2,000 from checking', when: 'now'},
      {app: 'Budget', title: 'Groceries on track', body: '$510 of $560 used', when: '2m'},
      {app: 'Wallet', title: 'Card added', body: 'Ready to tap and pay', when: '5m'},
    ],
  },
  {
    id: 'card',
    type: 'device',
    object: 'walletCard',
    duration: 5,
    eyebrow: 'Wallet',
    title: 'One card, one glance',
    body: 'A glass card with a specular sweep.',
    card: {number: '4242424242424242', holder: 'ALEX MORGAN', expires: '09/29', brand: 'Kit Pay'},
  },
  {
    id: 'app-screen',
    type: 'device',
    object: 'appScreen',
    duration: 7,
    eyebrow: 'App screen',
    title: 'Activity summary',
    body: 'Fields type in before the result updates.',
    fields: [
      {label: 'First entry', value: '42', at: 0.4},
      {label: 'Second entry', value: '18', at: 1.5},
      {label: 'Third entry', value: '7', at: 2.6},
    ],
    result: {label: 'Total', value: 67, format: 'int', at: 4.3},
  },
];

const DeviceDemoComposition: React.FC<{canvas: Canvas}> = ({canvas}) => {
  const frame = useCurrentFrame();
  return <SceneSequence frame={frame} theme={createTheme({canvas})} scenes={DEVICE_DEMO_SCENES} atmosphere="midnight-aurora" />;
};

export const KitDeviceCompositions: React.FC = () => (
  <>
    {(
      [
        ['Kit-Device-Demo', CANVAS.landscape60],
        ['Kit-Device-Demo-Vertical', CANVAS.vertical60],
      ] as const
    ).map(([id, canvas]) => (
      <Composition key={id} id={id} component={DeviceDemoComposition} defaultProps={{canvas}} durationInFrames={sceneSequenceFrames(DEVICE_DEMO_SCENES, canvas.fps)} width={canvas.width} height={canvas.height} fps={canvas.fps} />
    ))}
  </>
);
