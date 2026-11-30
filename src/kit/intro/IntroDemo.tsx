import React from 'react';
import {AbsoluteFill, Composition, Sequence, useCurrentFrame} from 'remotion';
import {SAMPLE_PACK, channelTheme} from '../brand/channelPack';
import {CANVAS, ThemeProvider} from '../tokens';
import type {Canvas} from '../tokens/types';
import {IntroSting} from './IntroSting';
import {INTRO_VARIANTS, type IntroVariant} from './pure';

const Variant: React.FC<{variant: IntroVariant; duration: number; canvas: Canvas}> = ({variant, duration, canvas}) => {
  const frame = useCurrentFrame();
  const theme = channelTheme(SAMPLE_PACK, 'dark', canvas);
  return (
    <ThemeProvider theme={theme}>
      <AbsoluteFill>
        <IntroSting frame={frame} theme={theme} pack={SAMPLE_PACK} variant={variant} duration={duration} fps={canvas.fps} />
      </AbsoluteFill>
    </ThemeProvider>
  );
};

const IntroDemo: React.FC<{canvas: Canvas; duration: number}> = ({canvas, duration}) => {
  const each = Math.round(duration * canvas.fps);
  return (
    <AbsoluteFill>
      {INTRO_VARIANTS.map((variant, i) => (
        <Sequence key={variant} from={i * each} durationInFrames={each}>
          <Variant variant={variant} duration={duration} canvas={canvas} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

const DEMOS = [
  {id: 'Kit-Intro-Demo', canvas: CANVAS.landscape60, duration: 2.4},
  {id: 'Kit-Intro-Demo-Vertical', canvas: CANVAS.vertical60, duration: 1.6},
] as const;

/** Kit-Intro-Demo (1920x1080, 2.4 s per variant) and Kit-Intro-Demo-Vertical (1080x1920, 1.6 s per variant): tile, bars, wordmark in sequence. */
export const KitIntroCompositions: React.FC = () => (
  <>
    {DEMOS.map(({id, canvas, duration}) => (
      <Composition key={id} id={id} component={IntroDemo} defaultProps={{canvas, duration}} durationInFrames={Math.round(duration * canvas.fps) * INTRO_VARIANTS.length} width={canvas.width} height={canvas.height} fps={canvas.fps} />
    ))}
  </>
);
