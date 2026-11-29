import React from 'react';
import {useTheme} from '../tokens/ThemeProvider';
import {unit, safeRect} from '../tokens/helpers';
import type {Theme, TypeRole} from '../tokens/types';
import {metricsForTheme} from '../text/metrics';
import {KINETIC_MIN_TEXT} from '../text/kineticMath';
import {cascadeWordState, cascadeWords, fitKinetic, SETTLE_EXTRA_EM, trackingSettleState} from './kineticVariants';
import type {KineticVariantName} from './names';

export interface KineticTextProps {
  variant: KineticVariantName;
  text: string;
  frame: number;
  /** Seconds. */
  start: number;
  /** Largest font size, px (floored at 28). Default 96 * unit. Long strings shrink toward half of it instead of overflowing. */
  fontSize?: number;
  maxWidth?: number;
  maxLines?: number;
  align?: 'left' | 'center';
  role?: TypeRole;
  color?: string;
  /** data-kit-role for layout lint. Default 'secondary'. */
  kitRole?: 'hero' | 'secondary';
  theme?: Theme;
  fps?: number;
}

/**
 * Two kinetic variants on top of the kit's set (LineMaskReveal, NumberToWord, EmphasisScale):
 * `trackingSettle` (tracking closes from open to optical while the line fades in) and `baselineCascade`
 * (words rise through a mask one after another). Lines and sizes come from the width tables at the widest
 * tracking, so long strings fit; every value is a pure function of `frame`.
 * @example <KineticText variant="baselineCascade" text="Rent took a bigger bite this year" frame={frame} start={0.3} />
 */
export const KineticText: React.FC<KineticTextProps> = ({variant, text, frame, start, fontSize, maxWidth, maxLines = 3, align = 'center', role = 'title', color, kitRole = 'secondary', theme: themeProp, fps}) => {
  const ctx = useTheme();
  const theme = themeProp ?? ctx;
  const u = unit(theme);
  const time = frame / (fps ?? theme.canvas.fps);
  const t = theme.type[role];
  const weight = theme.weights[t.weight];
  const metrics = metricsForTheme(theme, weight, t.family);
  const top = Math.max(KINETIC_MIN_TEXT, fontSize ?? 96 * u);
  const width = maxWidth ?? safeRect(theme, 'title').width;
  const fit = fitKinetic(text, {maxWidth: width, maxFontSize: top, minFontSize: Math.max(KINETIC_MIN_TEXT, top / 2), metrics, trackingEm: t.tracking, lineHeight: t.lineHeight, maxLines}, variant === 'trackingSettle' ? SETTLE_EXTRA_EM : 0);
  const size = fit.fontSize;
  const colorValue = color ?? theme.colors.text.primary;
  const lineStyle: React.CSSProperties = {fontFamily: theme.fonts[t.family], fontSize: size, fontWeight: weight, lineHeight: t.lineHeight, color: colorValue, whiteSpace: 'nowrap', textAlign: align};
  const gap = theme.motion.stagger.tight;
  const response = theme.motion.spring.SMOOTH;
  const words = variant === 'baselineCascade' ? cascadeWords(fit.lines, start, gap) : [];
  return (
    <div data-kit-role={kitRole} style={{width, display: 'flex', flexDirection: 'column', alignItems: align === 'center' ? 'center' : 'flex-start'}}>
      {fit.lines.map((line, i) => {
        if (variant === 'trackingSettle') {
          const s = trackingSettleState(time, start + i * theme.motion.stagger.base, {duration: theme.motion.duration.slow, finalEm: t.tracking});
          return <div key={i} style={{...lineStyle, opacity: s.opacity, letterSpacing: `${s.trackingEm}em`}}>{line}</div>;
        }
        const lineWords = words.filter((w) => w.line === i);
        return (
          <div key={i} style={{...lineStyle, letterSpacing: `${t.tracking}em`, display: 'flex', gap: `${metrics.space * size}px`}}>
            {lineWords.map((w, k) => {
              const s = cascadeWordState(time, w.start, {response, rise: size * 0.9});
              return (
                <span key={k} style={{display: 'inline-block', overflow: 'hidden', paddingBottom: `${size * 0.14}px`, marginBottom: `${-size * 0.14}px`}}>
                  <span style={{display: 'inline-block', opacity: s.opacity, transform: `translateY(${s.y}px)`}}>{w.text}</span>
                </span>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};
