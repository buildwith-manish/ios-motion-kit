import React from 'react';
import {Composition, staticFile, useCurrentFrame} from 'remotion';
import {Atmosphere} from '../background/Atmosphere';
import {NumberText} from '../text/NumberText';
import {CANVAS, ThemeProvider, createTheme} from '../tokens';
import {px} from '../tokens/helpers';
import type {Canvas} from '../tokens/types';
import type {HostBeat, HostLibrary, ExpressionChange} from './config';
import {HostReaction} from './HostReaction';
import {HOST_TOTAL_SECONDS} from './timing';
import {HOST_TOKENS} from './tokens';

/** The number starts rolling here and settles ROLL seconds later; the one beat lands at the settle. */
const ROLL_START = 1.2;
const ROLL = 1.4;
const SETTLE = ROLL_START + ROLL;
/** Still frame after the host has left, so the end reads as an end, not a loop point. */
const TAIL = 1;
/** Ends after the single reaction (entry starts 0.5 s before the beat) plus the tail. Nothing repeats. */
const DURATION = SETTLE - 0.5 + HOST_TOTAL_SECONDS + TAIL;

const LIBRARY: HostLibrary = {
  blazer: {
    calm: staticFile('kit/demo/host/blazer-cutout/calm.png'),
    stunned: staticFile('kit/demo/host/blazer-cutout/stunned.png'),
  },
};

/** Exactly one beat: the reaction plays once. */
const BEATS: readonly HostBeat[] = [{at: SETTLE, from: 'calm', to: 'stunned', side: 'right'}];

const HostCompareDemo: React.FC<{canvas: Canvas; expressionChange: ExpressionChange}> = ({canvas, expressionChange}) => {
  const frame = useCurrentFrame();
  const theme = createTheme({canvas});
  const number = <NumberText to={316} prefix="$" frame={frame} start={ROLL_START} duration={ROLL} role="number" fontSize={px(theme, HOST_TOKENS.demoNumberSize)} layout="reserve" theme={theme} />;
  return (
    <ThemeProvider theme={theme}>
      <Atmosphere frame={frame} preset="midnight-aurora" theme={theme}>
        <HostReaction beats={BEATS} library={LIBRARY} presentation="cutout" depth behind={number} expressionChange={expressionChange} theme={theme} />
      </Atmosphere>
    </ThemeProvider>
  );
};

const DEMOS = [
  ['Kit-HostReaction-Demo-Cut', 'cut'],
  ['Kit-HostReaction-Demo-Dissolve', 'dissolve'],
] as const;

/**
 * Kit-HostReaction-Demo-Cut and Kit-HostReaction-Demo-Dissolve (1920x1080 at 60 fps): identical except the expression
 * change (cut vs dissolve), for comparison. Cutout presentation, depth stage on, one big-number beat, played once.
 */
export const KitHostCompareCompositions: React.FC = () => {
  const canvas = CANVAS.landscape60;
  return (
    <>
      {DEMOS.map(([id, expressionChange]) => (
        <Composition key={id} id={id} component={HostCompareDemo} defaultProps={{canvas, expressionChange}} durationInFrames={Math.round(DURATION * canvas.fps)} width={canvas.width} height={canvas.height} fps={canvas.fps} />
      ))}
    </>
  );
};
