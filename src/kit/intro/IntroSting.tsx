import React from 'react';
import {Atmosphere} from '../background/Atmosphere';
import {channelTheme, type ChannelPack} from '../brand/channelPack';
import {Glass} from '../glass/Glass';
import {useTheme} from '../tokens/ThemeProvider';
import {elevationCss, radius, unit} from '../tokens/helpers';
import {textStyle} from '../tokens/text';
import type {Theme} from '../tokens/types';
import {
  INTRO_BAR_COUNT,
  introBarCollapse,
  introBarGrow,
  introExitPose,
  introTilePose,
  introTimeline,
  introWordmarkReveal,
  type IntroVariant,
} from './pure';

export interface IntroStingProps {
  /** Frame inside the intro (0 = first frame). */
  frame: number;
  /** Default: `channelTheme(pack, 'dark')` on the surrounding canvas. */
  theme?: Theme;
  pack: ChannelPack;
  /** 'tile' (default), 'bars' (3 bars collapse into the tile) or 'wordmark' (name only). */
  variant?: IntroVariant;
  /** Seconds, 1.2-3.0. Default 2.4. */
  duration?: number;
  /** Second the hit lands. Default 1.05 (clamped, see introTimeline). */
  hitAt?: number;
  fps?: number;
}

const BAR_HEIGHTS = [1, 1.7, 1.35];
const MASK_PAD = 0.15;

/**
 * Channel intro driven by a channelPack: glass monogram tile (or three bars that collapse into it), wordmark mask reveal on
 * the hit, soft exit (fade + scale 1.03). Atmosphere background, theme tokens only, one accent, no glow. Pure function of `frame`.
 * @example <IntroSting frame={frame} pack={SAMPLE_PACK} variant="bars" />
 */
export const IntroSting: React.FC<IntroStingProps> = ({frame, theme: themeProp, pack, variant = 'tile', duration, hitAt, fps}) => {
  const ctx = useTheme();
  const theme = themeProp ?? channelTheme(pack, 'dark', ctx.canvas);
  const rate = fps ?? theme.canvas.fps;
  const time = frame / rate;
  const u = unit(theme);
  const tl = introTimeline({duration, hitAt});
  const exit = introExitPose(time, tl);
  const reveal = introWordmarkReveal(time, tl);
  const portrait = theme.canvas.height > theme.canvas.width;
  const side = (portrait ? 300 : 260) * u;
  const nameSize = Math.max(28, (variant === 'wordmark' ? (portrait ? 120 : 140) : portrait ? 84 : 76) * u);
  const tagSize = Math.max(36, 36 * u);
  const showTile = variant !== 'wordmark';
  const collapse = variant === 'bars' ? introBarCollapse(time, tl) : 1;
  const pose = introTilePose(time, tl);
  const tileOpacity = variant === 'bars' ? Math.min(1, collapse * 1.4) : pose.opacity;
  const tileScale = variant === 'bars' ? 0.86 + 0.14 * collapse : pose.scale;
  const lineBox = nameSize * 1.15;
  const mask = (children: React.ReactNode, box: number): React.ReactNode => (
    <div style={{overflow: 'hidden', padding: `${box * MASK_PAD}px ${nameSize}px`, margin: `${-box * MASK_PAD}px ${-nameSize}px`}}>
      <div style={{transform: `translateY(${(1 - reveal) * box * (1 + MASK_PAD)}px)`, opacity: Math.min(1, reveal * 2.5)}}>{children}</div>
    </div>
  );
  const barW = side * 0.12;
  const bars = (
    <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: barW * 0.6}}>
      {Array.from({length: INTRO_BAR_COUNT}, (_, i) => {
        const g = introBarGrow(time, i, rate);
        const h = side * 0.55 * BAR_HEIGHTS[i] * g * (1 - collapse);
        return <div key={i} style={{width: barW, height: h, borderRadius: radius(theme, 'sm'), background: theme.colors.accent, opacity: 1 - collapse}} />;
      })}
    </div>
  );
  return (
    <Atmosphere frame={frame} theme={theme} preset="midnight-aurora" quiet style={{position: 'absolute', inset: 0}}>
      <div data-kit-role="intro" style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 40 * u, opacity: exit.opacity, transform: `scale(${exit.scale})`}}>
        {variant !== 'wordmark' && (
          <div data-kit-role="hero" style={{position: 'relative', width: side, height: side}}>
            {showTile && (
              <Glass tier="card" frame={frame} theme={theme} width={side} height={side} radius={radius(theme, 'xl')} style={{opacity: tileOpacity, transform: `scale(${tileScale})`, boxShadow: (theme.elevation ? elevationCss(theme.elevation.e2, u) : 'none'), display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                <span style={{...textStyle(theme, 'display', {color: 'accent'}), fontSize: side * (pack.monogram.length > 2 ? 0.34 : 0.44), lineHeight: 1, fontWeight: theme.weights.bold}}>{pack.monogram.toUpperCase()}</span>
              </Glass>
            )}
            {variant === 'bars' && bars}
          </div>
        )}
        <div data-kit-role="hero" style={{textAlign: 'center'}}>
          {mask(<div style={{...textStyle(theme, 'display', {color: 'primary'}), fontSize: nameSize, lineHeight: 1.15, whiteSpace: 'nowrap'}}>{pack.name}</div>, lineBox)}
          {pack.lockup.tagline && (
            <div style={{marginTop: 16 * u}}>{mask(<div style={{...textStyle(theme, 'body', {color: 'secondary', weight: 'bold'}), fontSize: tagSize, whiteSpace: 'nowrap'}}>{pack.lockup.tagline}</div>, tagSize * 1.3)}</div>
          )}
        </div>
      </div>
    </Atmosphere>
  );
};
