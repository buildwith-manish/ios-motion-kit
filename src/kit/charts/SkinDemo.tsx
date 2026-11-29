/** Kit-ChartSkins-Demo[-Vertical]: the same six charts (line, area, bar, stacked, sector, waterfall) in every skin; only the mark drawing changes. 75 frames per beat at 30 fps. */
import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {textStyle, ThemeProvider, unit, type Canvas} from '../tokens';
import {themeFromPack, STYLE_PACKS} from '../styles';
import {Chart} from './Chart';
import {AreaMark, BarMark, LineMark} from './marks';
import {SectorMark} from './SectorMark';
import {Waterfall} from './recipes';
import {CHART_SKINS, type ChartSkin} from './skins';

export const SKIN_DEMO_BEAT = 75;
export interface SkinBeat {skin: ChartSkin | undefined; patterns?: boolean; title: string}
export const SKIN_DEMO_BEATS: readonly SkinBeat[] = [
  {skin: undefined, title: 'Default look'},
  ...CHART_SKINS.map((skin) => ({skin, title: `Skin: ${skin}`})),
  {skin: 'flat', patterns: true, title: 'Flat with print-safe patterns'},
];

const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'];
const SHARES = [{label: 'Rent', value: 38}, {label: 'Food', value: 22}, {label: 'Saving', value: 18}, {label: 'Other', value: 22}];
const STEPS = [{label: 'Pay', value: 5200, total: true}, {label: 'Rent', value: -1900}, {label: 'Bonus', value: 700}, {label: 'Tax', value: -1100}, {label: 'Left', value: 0, total: true}];

const Panel: React.FC<{name: string; w: number; h: number; theme: ReturnType<typeof themeFromPack>; children: React.ReactNode}> = ({name, w, h, theme, children}) => (
  <div style={{width: w, height: h, display: 'flex', flexDirection: 'column', gap: 6 * unit(theme)}}>
    <div style={textStyle(theme, 'caption', {color: 'secondary', weight: 'bold'})}>{name}</div>
    <div style={{position: 'relative', flex: 1}}>{children}</div>
  </div>
);

const BeatScene: React.FC<{beat: SkinBeat; canvas: Canvas}> = ({beat, canvas}) => {
  const frame = useCurrentFrame();
  const theme = React.useMemo(() => themeFromPack(STYLE_PACKS.systemDark, 'dark', {}, canvas), [canvas]);
  const u = unit(theme);
  const portrait = canvas.height > canvas.width;
  const cols = portrait ? 2 : 3;
  const rows = portrait ? 3 : 2;
  const gap = 40 * u;
  const areaW = canvas.width * 0.88;
  const areaH = canvas.height * (portrait ? 0.7 : 0.66);
  const w = (areaW - gap * (cols - 1)) / cols;
  const h = (areaH - gap * (rows - 1)) / rows;
  const cw = Math.floor(w);
  const ch = Math.floor(h - 56 * u);
  const common = {frame, start: 0.2, theme, width: cw, height: ch, skin: beat.skin, patterns: beat.patterns};
  const sector = Math.min(cw, ch);
  return (
    <ThemeProvider theme={theme}>
      <AbsoluteFill style={{background: `linear-gradient(180deg, ${theme.colors.background.base}, ${theme.colors.background.deep})`, alignItems: 'center', justifyContent: 'center', gap: 36 * u, flexDirection: 'column'}}>
        <div style={textStyle(theme, 'title', {color: 'primary'})}>{beat.title}</div>
        <div style={{width: areaW, display: 'grid', gridTemplateColumns: `repeat(${cols}, ${w}px)`, gridAutoRows: `${h}px`, gap}}>
          <Panel name="Line" w={w} h={h} theme={theme}>
            <Chart x={QUARTERS} series={[{name: 'A', values: [4, 6, 5, 8]}, {name: 'B', values: [3, 4, 6, 5]}]} {...common}><LineMark /></Chart>
          </Panel>
          <Panel name="Area" w={w} h={h} theme={theme}>
            <Chart x={QUARTERS} series={[{name: 'A', values: [4, 6, 5, 8]}]} {...common}><AreaMark /></Chart>
          </Panel>
          <Panel name="Bar" w={w} h={h} theme={theme}>
            <Chart x={QUARTERS} series={[{name: 'A', values: [4, 6, 5, 8]}, {name: 'B', values: [3, 4, 6, 5]}]} {...common}><BarMark /></Chart>
          </Panel>
          <Panel name="Stacked" w={w} h={h} theme={theme}>
            <Chart x={QUARTERS} stacked series={[{name: 'A', values: [4, 6, 5, 8]}, {name: 'B', values: [3, 4, 6, 5]}]} {...common}><BarMark /></Chart>
          </Panel>
          <Panel name="Sector" w={w} h={h} theme={theme}>
            <div style={{display: 'flex', justifyContent: 'center'}}>
              <SectorMark data={SHARES} size={sector} thickness={Math.max(24, sector / 7 / u)} frame={frame} start={0.2} theme={theme} skin={beat.skin} patterns={beat.patterns} />
            </div>
          </Panel>
          <Panel name="Waterfall" w={w} h={h} theme={theme}>
            <Waterfall items={STEPS} {...common} />
          </Panel>
        </div>
      </AbsoluteFill>
    </ThemeProvider>
  );
};

export const SkinDemoScene: React.FC<{canvas: Canvas}> = ({canvas}) => {
  const frame = useCurrentFrame();
  const i = Math.min(SKIN_DEMO_BEATS.length - 1, Math.floor(frame / SKIN_DEMO_BEAT));
  return <BeatScene key={i} beat={SKIN_DEMO_BEATS[i]} canvas={canvas} />;
};
