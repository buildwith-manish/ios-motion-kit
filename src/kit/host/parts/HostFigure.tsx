import React, {useRef} from 'react';
import {Img} from 'remotion';
import {Glass} from '../../glass';
import {rgba} from '../../tokens/color';
import {elevationFilter, px, radius, unit} from '../../tokens/helpers';
import type {Theme} from '../../tokens/types';
import type {Presentation} from '../config';
import {HOST_TOKENS} from '../tokens';

export interface HostFigureProps {
  /** Image shown at dissolve 0. */
  srcFrom: string;
  /** Image shown at dissolve 1. */
  srcTo: string;
  /** Crossfade 0..1: the top (`srcTo`) image's opacity. */
  dissolve: number;
  presentation: Presentation;
  theme: Theme;
  /** Height of the shared image box in canvas px. Width follows HOST_TOKENS.imageAspect. */
  boxHeight: number;
}

const boxStyle: React.CSSProperties = {position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', objectFit: 'contain', display: 'block'};

/**
 * The host image(s): two <Img> stacked in exactly the same absolutely positioned box (same size, objectFit contain),
 * the top one at opacity = dissolve. No motion here; the parent applies transforms.
 * 'card' clips the raw image inside a rounded Glass card with a hairline border. 'cutout' is a transparent PNG with a
 * hairline edge (drop-shadow pair) and the theme's layered soft elevation shadow, no card, no glow.
 * In dev, differing natural sizes of the two images log a warning; both are still fitted to the same box.
 * @example <HostFigure srcFrom={calm} srcTo={stunned} dissolve={0.5} presentation="card" theme={theme} boxHeight={410} />
 */
export const HostFigure: React.FC<HostFigureProps> = ({srcFrom, srcTo, dissolve, presentation, theme, boxHeight}) => {
  const sizes = useRef<{from?: string; to?: string; warned?: boolean}>({});
  const check = (which: 'from' | 'to') => (e: React.SyntheticEvent<HTMLImageElement>) => {
    sizes.current[which] = `${e.currentTarget.naturalWidth}x${e.currentTarget.naturalHeight}`;
    const s = sizes.current;
    if (process.env.NODE_ENV !== 'production' && s.from && s.to && s.from !== s.to && !s.warned) {
      s.warned = true;
      console.warn(`HostFigure: image sizes differ (${s.from} vs ${s.to}); both are fitted to the same box, but check alignment.`);
    }
  };

  const d = Math.min(1, Math.max(0, dissolve));
  const imageAspect = presentation === 'cutout' ? HOST_TOKENS.cutoutImageAspect : HOST_TOKENS.imageAspect;
  const width = boxHeight * imageAspect;
  const hair = px(theme, HOST_TOKENS.hairlineWidth);
  const hairColor = rgba(theme.colors.text.primary, HOST_TOKENS.hairlineAlpha);

  const images = (
    <>
      <Img src={srcFrom} onLoad={check('from')} style={{...boxStyle, opacity: d >= 1 ? 0 : 1}} />
      <Img src={srcTo} onLoad={check('to')} style={{...boxStyle, opacity: d}} />
    </>
  );

  if (presentation === 'card') {
    return (
      <Glass tier="card" theme={theme} width={width} height={boxHeight} radius={HOST_TOKENS.cardRadius}>
        {images}
        <div
          aria-hidden
          style={{position: 'absolute', inset: 0, borderRadius: radius(theme, HOST_TOKENS.cardRadius), border: `${hair}px solid ${hairColor}`, pointerEvents: 'none'}}
        />
      </Glass>
    );
  }

  const spec = theme.elevation?.[HOST_TOKENS.cutoutElevation];
  const edge = `drop-shadow(${hair}px ${hair}px 0 ${hairColor}) drop-shadow(${-hair}px ${-hair}px 0 ${hairColor})`;
  const shadow = spec ? elevationFilter(spec, unit(theme)) : '';
  return (
    <div style={{position: 'relative', width, height: boxHeight, filter: `${edge} ${shadow}`.trim()}}>
      {images}
    </div>
  );
};
