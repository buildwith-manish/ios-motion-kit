import React from 'react';
import {Glass} from '../glass';
import {iosSpring} from '../motion';
import type {Theme} from '../tokens';
import {hatchCss, mixColor, type ChoroplethData, type ColorScale} from './colorScale';
import {mapStyleFromTheme} from './styles';
import {STATE_TILE_MIN_TEXT, stateRevealOrder, stateTileEmphasis, stateTileProgress, type StateRevealOrder} from './stateHeatLogic';
import {inkOn, tileGridLayout} from './tileGridLayout';

export interface StateHeatProps {
  theme: Theme;
  /** Frame number (passed in; pure). */
  frame: number;
  /** Second the first tile enters (default 0.6). */
  start?: number;
  /** Seconds over which all tiles have started (default 1.4). */
  spread?: number;
  /** 'value' lowest first (default), 'rank' highest first, 'grid' reading order. */
  order?: StateRevealOrder;
  /** {USPS code: value}; null / absent = missing (hatched). Values are plain numbers: no unit or topic is known here. */
  data: ChoroplethData;
  scale: ColorScale;
  box: {x0: number; y0: number; x1: number; y1: number};
  /** USPS codes that scale up and brighten while the rest dim. */
  highlight?: readonly string[];
  /** Second the highlight eases in (default: right after the reveal). */
  highlightAt?: number;
  /** Print the formatted value under the code, only when tiles are tall enough for >= 28 px text (default false). */
  showValues?: boolean;
  format?: (v: number) => string;
}

/**
 * Topic-agnostic US state heat map: a rounded glass tile per state and DC on the 11 x 8 grid (no GeoJSON), coloured from a
 * theme colour scale, entering on an iOS spring in value / rank order. Codes are >= 28 px (kit text floor): at 1080 px wide
 * 11 columns give ~79 px tiles, enough for a 2-letter code, so no two-column-pair layout is needed. Pure function of `frame`.
 * @example <StateHeat theme={theme} frame={frame} data={{CO: 12, TX: 30}} scale={scale} box={{x0: 96, y0: 240, x1: 1200, y1: 1000}} highlight={['TX']} />
 */
export const StateHeat: React.FC<StateHeatProps> = ({theme, frame, start = 0.6, spread = 1.4, order = 'value', data, scale, box, highlight, highlightAt, showValues = false, format = (v) => String(Math.round(v * 10) / 10)}) => {
  const layout = tileGridLayout(box);
  const style = mapStyleFromTheme(theme);
  const time = frame / theme.canvas.fps;
  const ids = stateRevealOrder(data, order);
  const n = ids.length;
  const hAt = highlightAt ?? start + spread + 0.3;
  const h = highlight && highlight.length ? iosSpring(time - hAt, 0.5) : 0;
  const withValue = showValues && layout.tile >= 2 * STATE_TILE_MIN_TEXT + 40;
  const codeSize = Math.max(STATE_TILE_MIN_TEXT, layout.tile * 0.34);
  const radius = layout.tile * 0.2;
  return (
    <div data-kit-role="hero" style={{position: 'absolute', left: layout.x0, top: layout.y0, width: layout.width, height: layout.height}}>
      {layout.tiles.map((t) => {
        const v = data[t.id];
        const has = typeof v === 'number' && Number.isFinite(v);
        const p = Math.min(1, Math.max(0, stateTileProgress(time, ids.indexOf(t.id), n, {start, spread})));
        const em = stateTileEmphasis(highlight, t.id, h);
        let fill = has ? scale.color(v) : style.missing;
        if (has) fill = mixColor(mixColor(fill, theme.colors.background.base, em.dim), theme.colors.text.primary, em.lift);
        const ink = has ? inkOn(fill) : theme.colors.text.secondary;
        return (
          <div key={t.id} data-tile={t.id} style={{position: 'absolute', left: t.x - layout.x0, top: t.y - layout.y0, width: t.size, height: t.size, opacity: 0.18 + 0.82 * p, transform: `scale(${(0.86 + 0.14 * p) * em.scale})`, zIndex: em.scale > 1 ? 2 : 1}}>
            <Glass tier="chip" radius={radius} width={t.size} height={t.size} style={{position: 'relative', overflow: 'hidden', padding: 0}}>
              <div style={{position: 'absolute', inset: 0, background: has ? fill : hatchCss(style.missingHatch, style.missing), opacity: 0.92}} />
              <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: ink, fontFamily: theme.fonts.body, fontWeight: theme.weights.bold, lineHeight: 1}}>
                <div style={{fontSize: codeSize}}>{t.id}</div>
                {withValue && has ? <div style={{fontSize: STATE_TILE_MIN_TEXT, fontWeight: theme.weights.regular, marginTop: 4, fontVariantNumeric: 'tabular-nums'}}>{format(v)}</div> : null}
              </div>
            </Glass>
          </div>
        );
      })}
    </div>
  );
};
