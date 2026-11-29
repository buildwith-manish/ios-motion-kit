/** Separate entry for Kit-Look-Demo[-Vertical]: four scenes (elevation, glass, hero card, hero coin + stat) lit by ONE theme.look (looks.payRanked). 240 frames at 30 fps. */
import React from 'react';
import {AbsoluteFill, Composition, registerRoot, useCurrentFrame} from 'remotion';
import {withKitFonts} from '../tokens/FontGate';
import {CANVAS, createTheme, elevationCss, lookedElevation, lookOf, looks, rgba, textStyle, ThemeProvider, unit, useTheme, type Canvas, type ElevationKey, type GlassTierName} from '../tokens';
import {Glass} from '../glass';
import {Finish} from '../finish';
import {NumberText} from '../text';
import {Hero3D} from '../hero3d';

const BEAT = 60;
const TITLES = ['Elevation', 'Glass', 'Hero card', 'Hero coin'];

const Backdrop: React.FC = () => {
  const theme = useTheme();
  const {angleDeg} = lookOf(theme).lightDir;
  const a = (angleDeg * Math.PI) / 180;
  const cx = 50 + 38 * Math.sin(a), cy = 50 - 38 * Math.cos(a); // the glow sits where the key light is
  return (
    <>
      <AbsoluteFill style={{background: theme.colors.background.base}} />
      <AbsoluteFill style={{background: `radial-gradient(ellipse at ${cx}% ${cy}%, ${rgba(theme.colors.background.lift, 0.75)} 0%, ${rgba(theme.colors.background.lift, 0)} 62%)`}} />
    </>
  );
};

const Elevation: React.FC = () => {
  const theme = useTheme();
  const u = unit(theme), portrait = theme.canvas.height > theme.canvas.width;
  return (
    <AbsoluteFill style={{display: 'flex', flexDirection: portrait ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', gap: 70 * u}}>
      {(['e1', 'e2', 'e3', 'e4'] as ElevationKey[]).map((k) => {
        const spec = lookedElevation(theme, k)!;
        return (
          <div key={k} style={{width: 300 * u, height: 190 * u, borderRadius: 28 * u, background: theme.colors.background.lift, boxShadow: elevationCss(spec, u), display: 'flex', alignItems: 'center', justifyContent: 'center', ...textStyle(theme, 'caption', {color: 'secondary'})}}>{k}</div>
        );
      })}
    </AbsoluteFill>
  );
};

const GlassScene: React.FC = () => {
  const theme = useTheme(), frame = useCurrentFrame();
  const u = unit(theme), portrait = theme.canvas.height > theme.canvas.width;
  return (
    <AbsoluteFill style={{display: 'flex', flexDirection: portrait ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', gap: 60 * u}}>
      {(['card', 'pill', 'chip', 'sheet'] as GlassTierName[]).map((tier) => (
        <Glass key={tier} tier={tier} radius={28 * u} width={290 * u} height={tier === 'pill' || tier === 'chip' ? 120 * u : 220 * u} frame={frame} style={{display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box'}}>
          <span style={textStyle(theme, 'caption', {color: 'primary'})}>{tier}</span>
        </Glass>
      ))}
    </AbsoluteFill>
  );
};

const CoinScene: React.FC = () => {
  const theme = useTheme(), frame = useCurrentFrame();
  const u = unit(theme), portrait = theme.canvas.height > theme.canvas.width;
  return (
    <AbsoluteFill>
      <Hero3D object="coin" frame={frame} start={BEAT * 3} />
      <Glass tier="card" radius={26 * u} width={340 * u} height={170 * u} frame={frame} style={{position: 'absolute', left: portrait ? (theme.canvas.width - 340 * u) / 2 : theme.canvas.width * 0.7, top: portrait ? theme.canvas.height * 0.72 : theme.canvas.height * 0.6, boxSizing: 'border-box', padding: 24 * u}}>
        <div style={textStyle(theme, 'caption', {color: 'secondary'})}>Sample index</div>
        <NumberText to={42.5} frame={frame - BEAT * 3} start={0.2} duration={0.8} decimals={1} role="number" fontSize={54 * u} />
      </Glass>
    </AbsoluteFill>
  );
};

const Scene: React.FC = () => {
  const theme = useTheme(), frame = useCurrentFrame();
  const i = Math.min(3, Math.floor(frame / BEAT));
  const {width, height} = theme.canvas;
  return (
    <Finish level="light">
      <Backdrop />
      {i === 0 && <Elevation />}
      {i === 1 && <GlassScene />}
      {i === 2 && <AbsoluteFill><Hero3D key="card" object="card" frame={frame} start={BEAT * 2} /></AbsoluteFill>}
      {i === 3 && <CoinScene />}
      <div style={{position: 'absolute', left: 0, width, top: height * 0.08, textAlign: 'center', ...textStyle(theme, 'caption', {color: 'accent'}), letterSpacing: '0.18em', textTransform: 'uppercase'}}>{TITLES[i]}</div>
    </Finish>
  );
};

const SHAPES: {key: string; canvas: Canvas}[] = [{key: '', canvas: CANVAS.landscape30}, {key: '-Vertical', canvas: CANVAS.vertical30}];

registerRoot(withKitFonts(() => (
  <>
    {SHAPES.map(({key, canvas}) => (
      <Composition key={key} id={`Kit-Look-Demo${key}`} durationInFrames={BEAT * 4} width={canvas.width} height={canvas.height} fps={canvas.fps} defaultProps={{}}
        component={() => (
          <ThemeProvider theme={createTheme({canvas, name: 'payRanked', look: looks.payRanked})}>
            <Scene />
          </ThemeProvider>
        )} />
    ))}
  </>
)));
