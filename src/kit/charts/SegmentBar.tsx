/**
 * One glass bar for a total split into labelled segments; one segment can be the hero (usually "what is left").
 * Pure function of `frame`. Geometry is in `segmentBar.ts`, motion in `segmentMotion.ts`.
 * - Hero: accent tone; other segments neutral theme tones (a `tone` override wins). Its number is the TRUE value,
 *   even when the minimum sliver made the segment wider than its share.
 * - Negative hero: loss tone, a minus sign in the number AND a down arrow; the bar runs past the total tick (not clipped).
 * - Opt-in `magnifier`: a small callout pointing at a sliver hero, after the hero lands.
 * - `mini`: slim bar, no legend, for use inside cards.
 */
import React from 'react';
import {Glass} from '../glass';
import {Icon} from '../icons';
import {iosSpring} from '../motion';
import {Chip} from '../ui';
import {consistentFormat} from '../text/consistentFormat';
import {formatNumber, type FormatPresetName, type FormatSpec} from '../text/format';
import {radius, space, textStyle, unit, type Theme} from '../tokens';
import {toneColor, textWidthPx, type Tone} from '../dataviz/common';
import {fittedSegmentBarWidth, segmentBarLayout, type SegmentBarSpec} from './segmentBar';
import {heroStartTime, magnifierTopRoom, segmentBarSizing, segmentProgress, withMinus, MAGNIFIER_LEADER} from './segmentMotion';

export interface SegmentBarProps extends SegmentBarSpec {
  frame: number;
  /** Seconds at which the bar starts to grow. Default 0. */
  start?: number;
  theme: Theme;
  width: number;
  /** formatNumber preset or spec for every figure. Default 'int'. */
  format?: FormatPresetName | FormatSpec;
  /** Slim bar, no legend, for use inside cards. Default false. */
  mini?: boolean;
  /** Callout that points at a sliver hero once it has landed (only when the minimum sliver is active). Default false. */
  magnifier?: boolean;
  barHeight?: number;
  /** Chip legend. Default true unless `mini`. */
  legend?: boolean;
  /** Big hero figure and label under the bar. Default true; a scene that shows the figure elsewhere (budgetBar's hero card) turns it off. */
  heroLine?: boolean;
  /** Legend figures. Default 'percent'. */
  labelMode?: 'percent' | 'value';
}

const NEUTRAL: readonly Tone[] = ['secondary', 'tertiary'];

export const SegmentBar: React.FC<SegmentBarProps> = ({frame, start = 0, theme, width, format = 'int', mini = false, magnifier = false, barHeight, legend, heroLine = true, labelMode = 'percent', ...spec}) => {
  const u = unit(theme);
  const time = frame / theme.canvas.fps;
  const size = segmentBarSizing(mini, u, barHeight, legend);
  const h = size.barHeight;
  const bigNumber = mini ? size.numberPx : size.numberPx * 1.5;

  // Fit everything (including an overflow past the total mark) inside `width`; layout is linear in width.
  const layout = segmentBarLayout(spec, fittedSegmentBarWidth(spec, width));
  const {places, totalX, overflowPx, extent} = layout;
  const hero = places.find((p) => p.isHero);
  const negative = !!hero?.negative;
  const fmt = consistentFormat(places.map((p) => p.value), format);
  const valueText = (v: number): string => withMinus(formatNumber(v, fmt), v);

  const count = places.length;
  let neutral = 0;
  const tones: Tone[] = places.map((p) => {
    if (p.isHero) return negative ? 'negative' : p.tone ?? 'accent';
    return p.tone ?? NEUTRAL[neutral++ % NEUTRAL.length];
  });
  const progress = places.map((p, i) => segmentProgress(time, start, i, count, p.isHero));
  const heroIndex = places.findIndex((p) => p.isHero);
  const heroP = heroIndex >= 0 ? progress[heroIndex] : 1;

  const gap = 3 * u;
  const showMagnifier = magnifier && layout.sliverActive && !!hero && !negative;
  const calloutText = hero ? `${valueText(hero.value)} · ${formatNumber(hero.trueShare, 'pct')}` : '';
  const calloutFont = textStyle(theme, 'caption', {weight: 'bold', tabular: true}).fontSize as number;
  const calloutW = textWidthPx(theme, 'caption', calloutText, {weight: 'bold', fontPx: calloutFont}) + 2 * space(theme, 4);
  const calloutH = calloutFont + 2 * space(theme, 2);
  const leader = MAGNIFIER_LEADER * u;
  const topRoom = showMagnifier ? magnifierTopRoom(calloutFont, space(theme, 2), leader) : 0;
  const heroCentre = hero ? hero.x + hero.width / 2 : 0;
  const calloutLeft = Math.max(0, Math.min(width - calloutW, heroCentre - calloutW / 2));
  const mag = showMagnifier ? Math.min(1, Math.max(0, iosSpring(time - (heroStartTime(start, count) + 0.55), 0.5))) : 0;

  return (
    <div style={{width, display: 'flex', flexDirection: 'column', gap: space(theme, 6)}}>
      <div style={{position: 'relative', width, height: topRoom + h}}>
        {showMagnifier && (
          <>
            <div data-kit-role="secondary" style={{position: 'absolute', left: calloutLeft, top: 0, opacity: mag, transform: `translateY(${(1 - mag) * 8 * u}px)`}}>
              <Glass tier="chip" theme={theme} radius={radius(theme, 'pill')} style={{display: 'inline-flex', alignItems: 'center', padding: `${space(theme, 2)}px ${space(theme, 4)}px`, whiteSpace: 'nowrap'}}>
                <span style={{...textStyle(theme, 'caption', {weight: 'bold', tabular: true}), color: toneColor(theme, tones[heroIndex])}}>{calloutText}</span>
              </Glass>
            </div>
            <div style={{position: 'absolute', left: heroCentre - u, top: calloutH, width: 2 * u, height: leader, background: toneColor(theme, tones[heroIndex]), opacity: mag, transformOrigin: 'top', transform: `scaleY(${mag})`}} />
          </>
        )}
        <Glass tier="chip" theme={theme} radius={radius(theme, 'lg')} style={{position: 'absolute', left: 0, top: topRoom, width: negative ? extent : totalX, height: h}}>
          <div style={{position: 'relative', width: '100%', height: '100%'}}>
            {places.map((p, i) => {
              if (p.negative) return null;
              return <div key={p.id} style={{position: 'absolute', top: 0, bottom: 0, left: p.x, width: Math.max(0, p.width * progress[i] - gap), background: toneColor(theme, tones[i])}} />;
            })}
            {negative && hero && <div style={{position: 'absolute', top: 0, bottom: 0, left: hero.x, width: Math.max(0, overflowPx * heroP), background: toneColor(theme, 'negative')}} />}
          </div>
        </Glass>
        {negative && <div style={{position: 'absolute', left: totalX - u, top: topRoom - 8 * u, width: 2 * u, height: h + 16 * u, background: toneColor(theme, 'primary')}} />}
      </div>
      {heroLine && hero && (
        <div style={{display: 'flex', alignItems: 'center', gap: space(theme, 3), opacity: Math.min(1, heroP)}}>
          <span style={{...textStyle(theme, 'title', {weight: 'bold', tabular: true}), fontSize: bigNumber, color: toneColor(theme, tones[heroIndex])}}>{valueText(hero.value)}</span>
          {negative && <Icon name="arrow-down" tone="negative" size={bigNumber * 0.8} theme={theme} />}
          <span style={{...textStyle(theme, 'body', {color: 'secondary'}), fontSize: size.numberPx * 0.7}}>{hero.label}</span>
        </div>
      )}
      {size.showLegend && (
        <div style={{display: 'flex', flexWrap: 'wrap', gap: space(theme, 4)}}>
          {places.map((p, i) => (
            <Chip key={p.id} frame={frame} start={start + 0.3 + i * 0.1} theme={theme} kitRole="rail" label={
              <span style={{...textStyle(theme, 'body', {weight: 'bold', tabular: true}), fontSize: size.numberPx, display: 'inline-flex', alignItems: 'center', gap: space(theme, 3)}}>
                <span style={{width: size.numberPx * 0.55, height: size.numberPx * 0.55, borderRadius: '50%', background: toneColor(theme, tones[i])}} />
                {p.label} · {labelMode === 'percent' ? withMinus(`${p.percent}%`, p.percent) : valueText(p.value)}
                {p.negative && <Icon name="arrow-down" tone="negative" size={size.numberPx * 0.7} theme={theme} />}
              </span>
            } />
          ))}
        </div>
      )}
    </div>
  );
};
