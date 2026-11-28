import React from 'react';
import {Composition, useCurrentFrame} from 'remotion';
import {CameraRig} from '../camera';
import {TransitionScene} from '../transitions';
import {CANVAS, createTheme, safeRect, ThemeProvider, unit, type Theme} from '../tokens';

export interface MotionBlurDemoProps extends Record<string, unknown> {
  /** Opt-in blur on TransitionScene and CameraRig; perf compositions render it off and on. */
  blur?: boolean;
}

const Card: React.FC<{theme: Theme; label: string}> = ({theme, label}) => {
  const safe = safeRect(theme, 'title');
  return (
    <div style={{position: 'absolute', inset: 0, background: theme.colors.background.base, color: theme.colors.text.primary, fontFamily: theme.fonts.display, fontWeight: theme.weights.bold}}>
      <div style={{position: 'absolute', left: safe.left, top: safe.top, width: safe.width, fontSize: 120 * unit(theme)}}>{label}</div>
    </div>
  );
};

/** 0-2 s: camera pan over a headline; 2-4 s: push transition between two cards. */
export const MotionBlurFrame: React.FC<MotionBlurDemoProps & {frame: number}> = ({blur = true, frame}) => {
  const theme = createTheme({canvas: CANVAS.landscape60});
  const {fps} = theme.canvas;
  const mb = blur ? {threshold: 1, shutter: 0.5, cap: 14} : false;
  return (
    <ThemeProvider theme={theme}>
      <div style={{position: 'relative', width: theme.canvas.width, height: theme.canvas.height, overflow: 'hidden', background: theme.colors.background.deep}}>
        {frame / fps < 2 ? (
          <CameraRig frame={frame} theme={theme} keyframes={[{t: 0, x: -400}, {t: 1.6, x: 0, ease: 'spring'}]} motionBlur={mb}>
            <Card theme={theme} label="Filmic motion" />
          </CameraRig>
        ) : (
          <TransitionScene frame={frame} theme={theme} kind="push" start={2.2} duration={0.8} motionBlur={mb && {shutter: 0.5, cap: 14}} outgoing={<Card theme={theme} label="Filmic motion" />} incoming={<Card theme={theme} label="Legible text" />} />
        )}
      </div>
    </ThemeProvider>
  );
};

const Frame: React.FC<MotionBlurDemoProps> = (props) => <MotionBlurFrame frame={useCurrentFrame()} {...props} />;

export const KitMotionBlurCompositions: React.FC = () => (
  <>
    {[['Kit-MotionBlur-Demo', true], ['Kit-MotionBlur-Perf-On', true], ['Kit-MotionBlur-Perf-Off', false]].map(([id, blur]) => (
      <Composition key={id as string} id={id as string} component={Frame} durationInFrames={240} width={CANVAS.landscape60.width} height={CANVAS.landscape60.height} fps={60} defaultProps={{blur: blur as boolean}} />
    ))}
  </>
);
