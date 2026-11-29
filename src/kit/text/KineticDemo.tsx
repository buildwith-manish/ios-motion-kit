import React from 'react';
import {Composition, useCurrentFrame} from 'remotion';
import {CANVAS, createTheme, space, ThemeProvider, unit} from '../index';
import type {Canvas} from '../tokens/types';
import {textStyle} from '../tokens/text';
import {EmphasisScale} from './EmphasisScale';
import {LineMaskReveal} from './LineMaskReveal';
import {NumberToWord} from './NumberToWord';

const SECONDS = 9;

const KineticScene: React.FC<{canvas: Canvas}> = ({canvas}) => {
  const frame = useCurrentFrame();
  const theme = createTheme({canvas});
  const u = unit(theme);
  const portrait = canvas.height > canvas.width;
  const width = canvas.width * (portrait ? 0.84 : 0.7);
  const label = {...textStyle(theme, 'body', {color: 'secondary', weight: 'bold'}), fontSize: Math.max(36, 36 * u)};
  const sentence = (portrait ? 56 : 72) * u;
  return (
    <ThemeProvider theme={theme}>
      <div style={{position: 'absolute', inset: 0, background: theme.colors.background.base, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: space(theme, 10)}}>
        <LineMaskReveal frame={frame} start={0.3} text="Premium motion starts with one clean line at a time" maxWidth={width} align="center" fontSize={(portrait ? 92 : 104) * u} />
        <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: space(theme, 3)}}>
          <div data-kit-role="secondary" style={label}>Swap a number for a word</div>
          <NumberToWord frame={frame} start={3.4} from="$43.8K" to="12% less" fontSize={140 * u} />
        </div>
        <div data-kit-role="secondary" style={{...textStyle(theme, 'body', {weight: 'regular'}), fontSize: sentence, textAlign: 'center', width, opacity: frame / canvas.fps > 5.2 ? 1 : 0.0001 + Math.min(1, frame / canvas.fps / 5.2)}}>
          Small changes feel <EmphasisScale frame={frame} start={6} fontSize={sentence}>bigger</EmphasisScale> when one word leads
        </div>
      </div>
    </ThemeProvider>
  );
};

export const KitKineticCompositions: React.FC = () => (
  <>
    {([['Kit-Kinetic-Demo', CANVAS.landscape60], ['Kit-Kinetic-Demo-Vertical', CANVAS.vertical60]] as const).map(([id, canvas]) => (
      <Composition key={id} id={id} component={KineticScene} defaultProps={{canvas}} durationInFrames={SECONDS * canvas.fps} width={canvas.width} height={canvas.height} fps={canvas.fps} />
    ))}
  </>
);
