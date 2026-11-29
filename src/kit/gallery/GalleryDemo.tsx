/** Kit-Gallery[-Vertical|-Square]: one still per cell of the pack x skin x chart x layout sweep (matrix.ts). 45 frames per cell at 30 fps. */
import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Chart} from '../charts/Chart';
import {AreaMark, BarMark, LineMark} from '../charts/marks';
import {Waterfall} from '../charts/recipes';
import {SectorMark} from '../charts/SectorMark';
import {formatOfCanvas} from '../layouts/geometry';
import {SceneSequence} from '../scenes/SceneSequence';
import type {SceneDefinition} from '../scenes/types';
import {STYLE_PACKS, themeFromPack} from '../styles';
import {safeRect, textStyle, ThemeProvider, unit, type Canvas} from '../tokens';
import {galleryBeatFrames, galleryCells, GALLERY_BEAT_SECONDS, type GalleryCell} from './matrix';

const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'];
const TWO = [{name: 'A', values: [4, 6, 5, 8]}, {name: 'B', values: [3, 4, 6, 5]}];
const SHARES = [{label: 'Rent', value: 38}, {label: 'Food', value: 22}, {label: 'Saving', value: 18}, {label: 'Other', value: 22}];
const STEPS = [{label: 'Pay', value: 5200, total: true}, {label: 'Rent', value: -1900}, {label: 'Bonus', value: 700}, {label: 'Tax', value: -1100}, {label: 'Left', value: 0, total: true}];

const statScene = (layout: GalleryCell['layout']): SceneDefinition => ({id: `gallery-${layout}`, type: 'stat', layout, duration: GALLERY_BEAT_SECONDS, transition: false, label: `Stat, ${layout}`, value: 3250, prefix: '$', delta: 'Same data, different frame'});

const ChartCell: React.FC<{cell: GalleryCell; canvas: Canvas; frame: number}> = ({cell, canvas, frame}) => {
  const theme = React.useMemo(() => themeFromPack(STYLE_PACKS[cell.pack], cell.appearance, {}, canvas), [cell.pack, cell.appearance, canvas]);
  const u = unit(theme);
  const safe = safeRect(theme, 'title');
  const titleH = 84 * u;
  const subH = 40 * u;
  const gap = 28 * u;
  const w = Math.floor(safe.width * 0.9);
  const h = Math.floor(safe.height * 0.82 - titleH - subH - gap * 2);
  const common = {frame, start: 0.2, theme, width: w, height: h, skin: cell.skin};
  const size = Math.min(w, h);
  const chart = (() => {
    switch (cell.chart) {
      case 'line': return <Chart x={QUARTERS} series={TWO} {...common}><LineMark /></Chart>;
      case 'area': return <Chart x={QUARTERS} series={[TWO[0]]} {...common}><AreaMark /></Chart>;
      case 'stacked': return <Chart x={QUARTERS} stacked series={TWO} {...common}><BarMark /></Chart>;
      case 'sector': return <div style={{display: 'flex', justifyContent: 'center'}}><SectorMark data={SHARES} size={size} thickness={Math.max(24, size / 7 / u)} frame={frame} start={0.2} theme={theme} skin={cell.skin} /></div>;
      case 'waterfall': return <Waterfall items={STEPS} {...common} />;
      default: return <Chart x={QUARTERS} series={TWO} {...common}><BarMark /></Chart>;
    }
  })();
  return (
    <ThemeProvider theme={theme}>
      <AbsoluteFill style={{background: `linear-gradient(180deg, ${theme.colors.background.base}, ${theme.colors.background.deep})`}}>
        <div style={{position: 'absolute', left: safe.left, top: safe.top, width: safe.width, height: safe.height, display: 'flex', flexDirection: 'column', alignItems: 'center', gap}}>
          <div style={{...textStyle(theme, 'title', {color: 'primary'}), height: titleH, whiteSpace: 'nowrap', overflow: 'hidden', fontSize: Math.min(textStyle(theme, 'title').fontSize as number, titleH * 0.8)}}>{cell.pack}</div>
          <div style={{...textStyle(theme, 'caption', {color: 'secondary', weight: 'bold'}), height: subH}}>{`${cell.skin ?? 'default'} / ${cell.chart}`}</div>
          <div style={{width: w, height: h, position: 'relative'}}>{chart}</div>
        </div>
      </AbsoluteFill>
    </ThemeProvider>
  );
};

const LayoutCell: React.FC<{cell: GalleryCell; canvas: Canvas; frame: number}> = ({cell, canvas, frame}) => {
  const theme = React.useMemo(() => themeFromPack(STYLE_PACKS[cell.pack], cell.appearance, {}, canvas), [cell.pack, cell.appearance, canvas]);
  const scenes = React.useMemo(() => [statScene(cell.layout)], [cell.layout]);
  return <SceneSequence frame={frame} theme={theme} scenes={scenes} atmosphere="graphite" key={formatOfCanvas(canvas)} />;
};

/** One cell per beat; `canvas` fixes the size so the gallery works in every format. */
export const GalleryScene: React.FC<{canvas: Canvas}> = ({canvas}) => {
  const frame = useCurrentFrame();
  const cells = React.useMemo(galleryCells, []);
  const beat = galleryBeatFrames(canvas.fps);
  const i = Math.min(cells.length - 1, Math.floor(frame / beat));
  const cell = cells[i];
  const local = frame - i * beat;
  return cell.view === 'layout' ? <LayoutCell key={cell.id} cell={cell} canvas={canvas} frame={local} /> : <ChartCell key={cell.id} cell={cell} canvas={canvas} frame={local} />;
};
