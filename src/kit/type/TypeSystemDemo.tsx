/** Kit-TypeSystem-Demo[-Vertical]: iOS text scale, number looks, rounded role, kinetic variants. 60 frames per beat (every beat moves in, so no stretch is static for a second) at 30 fps. */
import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {STYLE_PACKS, themeFromPack} from '../styles';
import {ThemeProvider, safeRect, space, unit, type Canvas} from '../tokens';
import {KineticText} from './KineticText';
import {IOS_TEXT_STYLES, applyTypeSystem, iosTextStyle} from './iosType';
import {IOS_TEXT_STYLE_NAMES} from './names';
import {numberStyle, roundedStyle, roundedTextWidth, timerText, ROUNDED_STYLES} from './numberStyles';

export const TYPE_DEMO_BEAT = 60;
export const TYPE_DEMO_BEATS = 5;
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

const LABELS: Record<(typeof IOS_TEXT_STYLE_NAMES)[number], string> = {
  largeTitle: 'Large Title', title1: 'Title 1', title2: 'Title 2', title3: 'Title 3', headline: 'Headline', body: 'Body text', callout: 'Callout', subhead: 'Subhead', footnote: 'Footnote', caption: 'Caption',
};

export const TypeSystemDemoScene: React.FC<{canvas: Canvas}> = ({canvas}) => {
  const frame = useCurrentFrame();
  const theme = React.useMemo(() => applyTypeSystem(themeFromPack(STYLE_PACKS.systemDark, 'dark', {}, canvas), 'ios'), [canvas]);
  const u = unit(theme);
  const beat = Math.min(TYPE_DEMO_BEATS - 1, Math.floor(frame / TYPE_DEMO_BEAT));
  const local = frame - beat * TYPE_DEMO_BEAT;
  const rect = safeRect(theme, 'title');
  const col: React.CSSProperties = {position: 'absolute', left: rect.left, top: rect.top, width: rect.width, height: rect.height, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: space(theme, 4)};
  const secs = local / canvas.fps;
  /** Item `i` of a beat: fades up with the theme's tight stagger and base duration. */
  const enter = (i: number): React.CSSProperties => {
    const p = clamp01((secs - i * theme.motion.stagger.tight) / theme.motion.duration.base);
    return {opacity: p, transform: `translateY(${(1 - p) * 24 * u}px)`};
  };
  return (
    <ThemeProvider theme={theme}>
      <AbsoluteFill style={{background: `linear-gradient(180deg, ${theme.colors.background.base}, ${theme.colors.background.deep})`}}>
        {beat === 0 && (
          <div style={{...col, alignItems: 'flex-start', gap: space(theme, 2)}}>
            {IOS_TEXT_STYLE_NAMES.map((n) => <div key={n} data-kit-role="secondary" style={{...iosTextStyle(theme, n, {color: n === 'largeTitle' ? 'primary' : 'secondary'}), ...enter(IOS_TEXT_STYLE_NAMES.indexOf(n))}}>{LABELS[n]} {IOS_TEXT_STYLES[n].pt}</div>)}
          </div>
        )}
        {beat === 1 && (
          <div style={col}>
            <div data-kit-role="hero" style={{...numberStyle(theme, 'numberTabular'), ...enter(0)}}>$48,250</div>
            <div data-kit-role="hero" style={{...numberStyle(theme, 'numberGradient'), ...enter(2)}}>+12.4%</div>
            <div data-kit-role="hero" style={{...numberStyle(theme, 'numberOutline'), ...enter(4)}}>1,248</div>
          </div>
        )}
        {beat === 2 && (
          <div style={{...col, flexDirection: 'row', gap: space(theme, 8)}}>
            <div data-kit-role="secondary" style={{...roundedStyle(theme, 'roundedBadge', {color: theme.colors.onAccent}), background: theme.colors.accent, borderRadius: theme.radius.pill, padding: `${space(theme, 2)}px ${space(theme, 5)}px`, ...enter(0)}}>New</div>
            <div data-kit-role="secondary" style={{...roundedStyle(theme, 'roundedTimer'), display: 'inline-block', width: roundedTextWidth('00:00', ROUNDED_STYLES.roundedTimer.size * u, 700, ROUNDED_STYLES.roundedTimer.tracking), textAlign: 'center', ...enter(2)}}>{timerText(165 - secs)}</div>
          </div>
        )}
        {beat === 3 && (
          <div style={col}>
            <KineticText variant="trackingSettle" text="Housing costs outpaced wages in nearly every large metro area" frame={local} start={0.05} maxLines={3} />
          </div>
        )}
        {beat === 4 && (
          <div style={col}>
            <KineticText variant="baselineCascade" text="Rent took a bigger bite of every paycheck this year" frame={local} start={0.05} maxLines={3} />
          </div>
        )}
      </AbsoluteFill>
    </ThemeProvider>
  );
};
