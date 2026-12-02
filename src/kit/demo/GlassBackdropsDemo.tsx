import React from 'react';
import {AbsoluteFill, Sequence} from 'remotion';
import {Chart, LineMark} from '../charts';
import {Glass} from '../glass';
import {fitAlbersUsa, MapCanvas, outlineLand, RegionLayer, useBakedTopo} from '../map';
import {createTheme, safeRect, space, textStyle, ThemeProvider, unit} from '../tokens';
import {safeText} from '../tokens/contrast';
import type {Canvas, GlassTierName, Theme} from '../tokens/types';

/** Seconds per scene: the real map, then the real chart. */
export const GLASS_BACKDROPS_SLOT = 3;
export const GLASS_BACKDROPS_SECONDS = GLASS_BACKDROPS_SLOT * 2;

/** Illustrative sample data (not real figures). */
const QUARTERS = ['2024-01-01', '2024-04-01', '2024-07-01', '2024-10-01', '2025-01-01', '2025-04-01', '2025-07-01', '2025-10-01', '2026-01-01', '2026-04-01', '2026-07-01', '2026-10-01'];
const SERIES = [
  {name: 'Series A', values: [0.0533, 0.0533, 0.0533, 0.0483, 0.0433, 0.0433, 0.0433, 0.0408, 0.0383, 0.0383, 0.0358, 0.0333]},
  {name: 'Series B', values: [0.0395, 0.0442, 0.0409, 0.0428, 0.0457, 0.0442, 0.0421, 0.0415, 0.0409, 0.0402, 0.0391, 0.0384]},
  {name: 'Series C', values: [0.0664, 0.0711, 0.0691, 0.0682, 0.0683, 0.0683, 0.0675, 0.0668, 0.0661, 0.0648, 0.0636, 0.0629]},
];

const TIER_LABEL: Record<GlassTierName, string> = {card: 'Card', pill: 'Pill', chip: 'Chip', sheet: 'Sheet'};

/**
 * The four glass tiers laid out over the middle of the frame, where the scene behind them has the most detail
 * (coast lines, state borders, chart lines). Glass sits directly in the scene's AbsoluteFill: no opacity or filter
 * ancestor, so backdrop-filter really samples the map or the chart.
 */
export const GlassCluster: React.FC<{theme: Theme; frame: number; title: string}> = ({theme, frame, title}) => {
  const u = unit(theme);
  const portrait = theme.canvas.height > theme.canvas.width;
  const safe = safeRect(theme, 'title');
  const gap = space(theme, 6);
  const label = (tier: GlassTierName, size: 'caption' | 'body' = 'caption') => ({...textStyle(theme, size, {weight: 'bold'}), color: safeText(theme, 'primary', tier)});
  const sheetW = portrait ? safe.width : safe.width * 0.46;
  const sheetH = portrait ? 420 * u : 440 * u;
  const colW = portrait ? safe.width : safe.width * 0.46;
  const rowH = 104 * u;
  return (
    <div style={{position: 'absolute', left: safe.left, top: safe.top + (safe.height - (portrait ? sheetH + gap + 300 * u + gap + rowH : sheetH)) / 2, width: safe.width, display: 'flex', flexDirection: portrait ? 'column' : 'row', gap, alignItems: 'flex-start'}}>
      <Glass tier="sheet" width={sheetW} height={sheetH} frame={frame} shimmerAt={0.4} style={{boxSizing: 'border-box', padding: space(theme, 8), display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: space(theme, 3)}}>
        <div style={label('sheet', 'body')}>{TIER_LABEL.sheet}</div>
        <div style={{...textStyle(theme, 'title'), color: safeText(theme, 'primary', 'sheet')}}>{title}</div>
        <div style={{...textStyle(theme, 'body'), color: safeText(theme, 'secondary', 'sheet')}}>The scene stays readable behind the glass.</div>
      </Glass>
      <div style={{width: colW, display: 'flex', flexDirection: 'column', gap}}>
        <Glass tier="card" width="100%" height={300 * u} frame={frame} shimmerAt={0.6} style={{boxSizing: 'border-box', padding: space(theme, 8), display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: space(theme, 2)}}>
          <div style={label('card')}>{TIER_LABEL.card}</div>
          <div style={{...textStyle(theme, 'number', {tabular: true}), color: safeText(theme, 'primary', 'card')}}>$4,210</div>
          <div style={{...textStyle(theme, 'caption'), color: safeText(theme, 'tertiary', 'card')}}>per month, illustrative</div>
        </Glass>
        <div style={{display: 'flex', gap}}>
          <Glass tier="pill" width={colW * 0.56} height={rowH} frame={frame} shimmerAt={0.8} style={{boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
            <span style={label('pill')}>{TIER_LABEL.pill}</span>
          </Glass>
          <Glass tier="chip" width={colW * 0.38} height={rowH} frame={frame} shimmerAt={1} style={{boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
            <span style={label('chip')}>{TIER_LABEL.chip}</span>
          </Glass>
        </div>
      </div>
    </div>
  );
};

/** Glass over the baked US states map (outline + RegionLayer, the same layers the map demos use). Needs `npm run kit:fetch-data` first. */
export const GlassOverMap: React.FC<{theme: Theme; frame: number}> = ({theme, frame}) => {
  const {width, height} = theme.canvas;
  const outline = useBakedTopo('outline.json');
  if (!outline) return null;
  const projection = fitAlbersUsa(outlineLand(outline), width, height, Math.round(Math.min(width, height) * 0.04));
  return (
    <AbsoluteFill>
      <MapCanvas projection={projection}>
        <RegionLayer kind="state" highlight={['08', '29', '13']} />
      </MapCanvas>
      <GlassCluster theme={theme} frame={frame} title="Glass over a map" />
    </AbsoluteFill>
  );
};

/** Glass over a settled three-line chart (grid, axis labels, series colours): the other busy backdrop. */
export const GlassOverChart: React.FC<{theme: Theme; frame: number}> = ({theme, frame}) => {
  const safe = safeRect(theme, 'action');
  return (
    <AbsoluteFill style={{background: theme.colors.background.base}}>
      <div style={{position: 'absolute', left: safe.left, top: safe.top, width: safe.width, height: safe.height}}>
        <Chart x={QUARTERS} xType="time" timeLabel="quarter" yFormat="pct" yTicks={5} zero={false} width={safe.width} height={safe.height} idPrefix="gbd" series={SERIES}>
          <LineMark />
        </Chart>
      </div>
      <GlassCluster theme={theme} frame={frame} title="Glass over a chart" />
    </AbsoluteFill>
  );
};

/** Pure view: map scene, then chart scene, on the given canvas. `frame` is a prop. */
export const GlassBackdropsView: React.FC<{frame: number; canvas: Canvas}> = ({frame, canvas}) => {
  const theme = createTheme({canvas});
  const slot = GLASS_BACKDROPS_SLOT * canvas.fps;
  return (
    <ThemeProvider theme={theme}>
      <Sequence from={0} durationInFrames={slot}>
        <GlassOverMap theme={theme} frame={frame} />
      </Sequence>
      <Sequence from={slot} durationInFrames={slot}>
        <GlassOverChart theme={theme} frame={frame - slot} />
      </Sequence>
    </ThemeProvider>
  );
};
