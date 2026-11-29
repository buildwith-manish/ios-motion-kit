import React from 'react';
import {Composition, useCurrentFrame} from 'remotion';
import {Atmosphere} from '../background';
import {CANVAS, createTheme, safeRect, space, textStyle, ThemeProvider} from '../tokens';
import type {Canvas, Theme} from '../tokens/types';
import {MonogramTile, StateBadge} from './BrandTiles';

export const TILES_DEMO_SECONDS = 6;

/** Topic-agnostic rows: cities, states and companies, all drawn from the same two components. */
const CITY_ROW: ReadonlyArray<{id: string; label: string; rank: number}> = [
  {id: 'San Francisco', label: 'SF', rank: 1},
  {id: 'New York', label: 'NY', rank: 2},
  {id: 'Austin', label: 'ATX', rank: 3},
];
const STATE_ROW: ReadonlyArray<{abbr: string; value: string}> = [
  {abbr: 'CA', value: '482'},
  {abbr: 'TX', value: '317'},
  {abbr: 'WA', value: '201'},
  {abbr: 'NY', value: '188'},
];
const COMPANY_ROW: ReadonlyArray<{id: string; label: string}> = [
  {id: 'Acme Robotics', label: 'AR'},
  {id: 'Nova Freight', label: 'NF'},
  {id: 'Bluepeak', label: 'BP'},
];

const TilesDashboard: React.FC<{frame: number; theme: Theme}> = ({frame, theme}) => {
  const safe = safeRect(theme, 'title');

  return (
    <ThemeProvider theme={theme}>
      <Atmosphere frame={frame} preset="midnight-aurora" quiet theme={theme}>
        <div style={{position: 'absolute', left: safe.left, top: safe.top, width: safe.width, height: safe.height, display: 'flex', flexDirection: 'column', gap: space(theme, 8), boxSizing: 'border-box'}}>
          <div>
            <div style={textStyle(theme, 'title', {weight: 'bold'})}>Top cities</div>
            <div data-kit-role="tile-row" style={{display: 'flex', gap: space(theme, 4), marginTop: space(theme, 4), flexWrap: 'wrap'}}>
              {CITY_ROW.map((c) => <MonogramTile key={c.id} id={c.id} label={c.label} size="lg" rank={c.rank} />)}
            </div>
          </div>
          <div>
            <div style={textStyle(theme, 'title', {weight: 'bold'})}>By state</div>
            <div data-kit-role="tile-row" style={{display: 'flex', gap: space(theme, 5), marginTop: space(theme, 4), flexWrap: 'wrap'}}>
              {STATE_ROW.map((s) => <StateBadge key={s.abbr} abbr={s.abbr} value={s.value} size="md" />)}
            </div>
          </div>
          <div>
            <div style={textStyle(theme, 'title', {weight: 'bold'})}>Partners</div>
            <div data-kit-role="tile-row" style={{display: 'flex', gap: space(theme, 4), marginTop: space(theme, 4), flexWrap: 'wrap'}}>
              {COMPANY_ROW.map((c) => <MonogramTile key={c.id} id={c.id} label={c.label} size="sm" />)}
            </div>
          </div>
        </div>
      </Atmosphere>
    </ThemeProvider>
  );
};

const TilesDemoComposition: React.FC<{canvas: Canvas}> = ({canvas}) => {
  const frame = useCurrentFrame();
  return <TilesDashboard frame={frame} theme={createTheme({canvas})} />;
};

export const KitTilesCompositions: React.FC = () => (
  <>
    {(
      [
        ['Kit-Tiles-Demo', CANVAS.landscape30],
        ['Kit-Tiles-Demo-Vertical', CANVAS.vertical30],
      ] as const
    ).map(([id, canvas]) => (
      <Composition key={id} id={id} component={TilesDemoComposition} defaultProps={{canvas}} durationInFrames={TILES_DEMO_SECONDS * canvas.fps} width={canvas.width} height={canvas.height} fps={canvas.fps} />
    ))}
  </>
);
