import React from 'react';
import {Composition, useCurrentFrame} from 'remotion';
import {CANVAS, createTheme, moneyFeatures, scaleStyle, space, ThemeProvider, unit, type Theme} from '../index';
import {NumberText} from '../text';

/** Demo length in seconds. */
export const TYPE_DEMO_SECONDS = 4;

const Label: React.FC<{theme: Theme; children: string}> = ({theme, children}) => (
  <div style={{fontFamily: theme.fonts.body, fontSize: 28 * unit(theme), letterSpacing: '0.04em', color: theme.colors.text.tertiary, fontWeight: theme.weights.bold, marginBottom: space(theme, 2)}}>{children}</div>
);

/**
 * Type polish demo: hero numerals in weights 700 / 400 (heroLight) / 500, tracking by size, and the opt-in money case
 * features next to the default. Elements carry data-kit-role so CI (kit_font_still) proves the weights are really used.
 */
export const TypeDemo: React.FC<{theme: Theme}> = ({theme}) => {
  const frame = useCurrentFrame();
  const u = unit(theme);
  const col: React.CSSProperties = {flex: 1, minWidth: 0};
  return (
    <div style={{position: 'absolute', inset: 0, background: theme.colors.background.base, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
      <ThemeProvider theme={theme}>
        <div style={{display: 'flex', flexDirection: 'column', gap: space(theme, 10), width: '88%'}}>
          <div style={{display: 'flex', gap: space(theme, 8)}}>
            <div style={col}><Label theme={theme}>HERO 700</Label><div data-kit-role="hero" data-kit-weight="700" style={scaleStyle(theme, 'hero', {scale: 0.7})}>$12,400</div></div>
            <div style={col}><Label theme={theme}>HEROLIGHT 400</Label><div data-kit-role="heroLight" data-kit-weight="400" style={scaleStyle(theme, 'heroLight', {scale: 0.7})}>$12,400</div></div>
            <div style={col}><Label theme={theme}>HERO 500</Label><div data-kit-role="hero500" data-kit-weight="500" style={scaleStyle(theme, 'hero', {scale: 0.7, weight: 'medium'})}>$12,400</div></div>
          </div>
          <div style={{display: 'flex', gap: space(theme, 8)}}>
            <div style={col}><Label theme={theme}>FIXED TRACKING</Label><div style={scaleStyle(theme, 'number')}>$1,248.00</div></div>
            <div style={col}><Label theme={theme}>AUTO TRACKING</Label><div style={scaleStyle(theme, 'number', {autoTracking: true})}>$1,248.00</div></div>
          </div>
          <div style={{display: 'flex', gap: space(theme, 8)}}>
            <div style={col}><Label theme={theme}>TNUM</Label><NumberText prefix="$" to={1248} frame={frame} start={0} duration={0.5} role="number" weight="light" /></div>
            <div style={col}><Label theme={theme}>TNUM + CASE (NO-OP: SUBSETS LACK case)</Label><NumberText prefix="$" to={1248} frame={frame} start={0} duration={0.5} role="number" weight="light" moneyCase /></div>
            <div style={col}><Label theme={theme}>CASE + ZERO (NO-OP)</Label><div style={{...scaleStyle(theme, 'number', {weight: 'medium'}), fontFeatureSettings: moneyFeatures({zero: true})}}>+$1,000</div></div>
          </div>
        </div>
      </ThemeProvider>
    </div>
  );
};

/**
 * Registers Kit-Type-Demo (landscape 60).
 * @example <KitTypeCompositions />
 */
export const KitTypeCompositions: React.FC = () => (
  <Composition id="Kit-Type-Demo" component={TypeDemo} durationInFrames={TYPE_DEMO_SECONDS * CANVAS.landscape60.fps} width={CANVAS.landscape60.width} height={CANVAS.landscape60.height} fps={CANVAS.landscape60.fps} defaultProps={{theme: createTheme({canvas: CANVAS.landscape60})}} />
);
