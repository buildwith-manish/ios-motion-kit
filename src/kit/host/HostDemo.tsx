import React from 'react';
import {AbsoluteFill, Composition, staticFile, useCurrentFrame} from 'remotion';
import {Atmosphere} from '../background/Atmosphere';
import {NumberText} from '../text/NumberText';
import {CANVAS, ThemeProvider, createTheme} from '../tokens';
import {px} from '../tokens/helpers';
import type {Canvas} from '../tokens/types';
import type {HostBeat, HostLibrary} from './config';
import {HostReaction} from './HostReaction';
import {HOST_TOKENS} from './tokens';

/** Demo length in seconds. */
const DURATION = 8;
/** The number starts rolling here and settles ROLL seconds later; beat 1 lands at the settle. */
const ROLL_START = 1.2;
const ROLL = 1.4;
const SETTLE = ROLL_START + ROLL;

const LIBRARY: HostLibrary = {
  blazer: {
    calm: staticFile('kit/demo/host/blazer/calm.png'),
    stunned: staticFile('kit/demo/host/blazer/stunned.png'),
  },
};

const BEATS: readonly HostBeat[] = [
  {at: SETTLE, from: 'calm', to: 'stunned', side: 'right'},
  {at: 5.5, from: 'calm', to: 'stunned', side: 'left', intensity: 0.5},
];

const HostDemo: React.FC<{canvas: Canvas}> = ({canvas}) => {
  const frame = useCurrentFrame();
  const theme = createTheme({canvas});
  return (
    <ThemeProvider theme={theme}>
      <Atmosphere frame={frame} preset="midnight-aurora" theme={theme}>
        <AbsoluteFill style={{display: 'flex', alignItems: 'center', justifyContent: 'center', paddingBottom: canvas.height * HOST_TOKENS.figureHeightRatio}}>
          <NumberText to={316} prefix="$" frame={frame} start={ROLL_START} duration={ROLL} role="number" fontSize={px(theme, HOST_TOKENS.demoNumberSize)} layout="reserve" theme={theme} />
        </AbsoluteFill>
        <HostReaction beats={BEATS} library={LIBRARY} presentation="card" theme={theme} />
      </Atmosphere>
    </ThemeProvider>
  );
};

const DEMOS = [
  ['Kit-HostReaction-Demo', CANVAS.landscape60],
  ['Kit-HostReaction-Demo-Vertical', CANVAS.vertical30],
] as const;

/** Kit-HostReaction-Demo (1920x1080 at 60 fps) and Kit-HostReaction-Demo-Vertical (1080x1920 at 30 fps), about 8 s each. */
export const KitHostCompositions: React.FC = () => (
  <>
    {DEMOS.map(([id, canvas]) => (
      <Composition key={id} id={id} component={HostDemo} defaultProps={{canvas}} durationInFrames={DURATION * canvas.fps} width={canvas.width} height={canvas.height} fps={canvas.fps} />
    ))}
  </>
);
