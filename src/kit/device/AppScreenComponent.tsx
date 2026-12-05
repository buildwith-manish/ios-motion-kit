import React from 'react';
import type {CSSProperties} from 'react';
import {OffthreadVideo, staticFile} from 'remotion';
import {iosSpring, SPRING} from '../motion';
import {NumberText} from '../text';
import {radius, space, textStyle, unit, useTheme} from '../tokens';
import {rgba} from '../tokens/color';
import type {Theme} from '../tokens/types';
import {
  appScreenContent, appScreenLayout, appScreenValidationIssues, fieldCursorOn, typedText,
  type AppScreenCapture, type AppScreenField, type AppScreenResult,
} from './appScreen';

export interface AppScreenProps {
  width: number;
  height: number;
  title: string;
  fields: readonly AppScreenField[];
  result: AppScreenResult;
  frame: number;
  capture?: AppScreenCapture;
  theme?: Theme;
  style?: CSSProperties;
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

const captureSource = (src: string): string =>
  /^(?:[a-z][a-z\d+.-]*:|\/)/i.test(src) ? src : staticFile(src);

/** The app mock is frame-driven; an optional recording replaces the same screen box. */
export const AppScreen: React.FC<AppScreenProps> = ({
  width,
  height,
  title,
  fields,
  result,
  frame,
  capture,
  theme: themeProp,
  style,
}) => {
  const contextTheme = useTheme();
  const theme = themeProp ?? contextTheme;
  if (!Number.isFinite(frame)) throw new RangeError('AppScreen: frame must be finite');
  if (![width, height].every(Number.isFinite) || width <= 0 || height <= 0) {
    throw new RangeError('AppScreen: width and height must be finite and positive screen pixels');
  }
  const issues = appScreenValidationIssues({object: 'appScreen', title, fields, result, capture});
  if (issues.length) throw new RangeError(`AppScreen: ${issues[0].path}: ${issues[0].message}`);
  const content = appScreenContent(capture);
  if (content.kind === 'capture') {
    return (
      <div style={{position: 'relative', width, height, overflow: 'hidden', background: theme.colors.background.deep, ...style}}>
        <OffthreadVideo
          src={captureSource(content.src)}
          trimBefore={Math.round(content.startFrom * theme.canvas.fps)}
          muted
          style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover'}}
        />
      </div>
    );
  }

  const layout = appScreenLayout(width, height, fields.length);
  const u = unit(theme);
  const time = frame / theme.canvas.fps;
  const labelFont = Math.max(18 * u, Math.min(theme.type.caption.size * u, layout.fields[0].h * 0.26));
  const valueFont = Math.max(22 * u, Math.min(theme.type.body.size * u, layout.fields[0].h * 0.34));
  const titleFont = Math.max(24 * u, Math.min(theme.type.title.size * u * 0.42, layout.title.h * 0.78));
  const resultProgress = clamp01(iosSpring(time - result.at, SPRING.SMOOTH));
  const resultFont = Math.max(28 * u, Math.min(theme.type.number.size * u * 0.42, layout.result.h * 0.42));

  return (
    <div style={{position: 'relative', width, height, overflow: 'hidden', background: theme.colors.background.base, color: theme.colors.text.primary, ...style}}>
      <div style={{position: 'absolute', left: layout.title.x, top: layout.title.y, width: layout.title.w, height: layout.title.h, display: 'flex', alignItems: 'center'}}>
        <div style={{...textStyle(theme, 'title', {weight: 'bold'}), width: '100%', fontSize: titleFont, lineHeight: 1.08, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>
          {title}
        </div>
      </div>
      {fields.map((field, index) => {
        const row = layout.fields[index];
        const visible = typedText(field.value, time, field.at);
        const nextAt = fields[index + 1]?.at;
        const showCursor = fieldCursorOn(time, field, nextAt);
        return (
          <div
            key={`${field.label}-${index}`}
            style={{
              position: 'absolute',
              left: row.x,
              top: row.y,
              width: row.w,
              height: row.h,
              boxSizing: 'border-box',
              display: 'flex',
              alignItems: 'center',
              gap: space(theme, 2),
              padding: `${space(theme, 2)}px ${space(theme, 3)}px`,
              border: `${space(theme, 1) * 0.5}px solid ${rgba(theme.colors.text.primary, 0.12)}`,
              borderRadius: radius(theme, 'md'),
              background: rgba(theme.colors.text.primary, 0.06),
            }}
          >
            <div style={{...textStyle(theme, 'caption', {color: 'secondary'}), width: row.labelWidth, flex: 'none', fontSize: labelFont, lineHeight: 1.1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>
              {field.label}
            </div>
            <div style={{...textStyle(theme, 'body', {weight: 'bold'}), minWidth: 0, flex: 1, fontSize: valueFont, lineHeight: 1.1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', direction: 'ltr'}}>
              {visible}
              {showCursor ? <span aria-hidden style={{display: 'inline-block', width: space(theme, 1) * 0.5, height: valueFont, marginLeft: space(theme, 1) * 0.5, verticalAlign: 'middle', background: theme.colors.accent}} /> : null}
            </div>
          </div>
        );
      })}
      <div
        style={{
          position: 'absolute',
          left: layout.result.x,
          top: layout.result.y,
          width: layout.result.w,
          height: layout.result.h,
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          justifyContent: 'center',
          gap: space(theme, 1),
          padding: `${space(theme, 3)}px ${space(theme, 4)}px`,
          borderRadius: radius(theme, 'lg'),
          background: rgba(theme.colors.accent, 0.14),
          opacity: resultProgress,
          transform: `scale(${0.98 + resultProgress * 0.02})`,
          transformOrigin: 'center',
        }}
      >
        <div style={{...textStyle(theme, 'caption', {color: 'secondary'}), fontSize: labelFont, lineHeight: 1.1}}>{result.label}</div>
        <NumberText
          frame={frame}
          from={0}
          to={result.value}
          start={result.at}
          duration={0.9}
          format={result.format ?? 'int'}
          role="number"
          weight="bold"
          color="accent"
          fontSize={resultFont}
          theme={theme}
        />
      </div>
    </div>
  );
};
