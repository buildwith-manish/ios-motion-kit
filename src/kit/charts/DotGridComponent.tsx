import React from 'react';
import type {CSSProperties} from 'react';
import {microEventAt, iosSpring, SPRING} from '../motion';
import {rgba} from '../tokens/color';
import {radius, space, unit, useTheme} from '../tokens';
import {textStyle} from '../tokens/text';
import type {Theme} from '../tokens/types';
import {NumberText} from '../text';
import type {FormatPresetName, FormatSpec} from '../text/format';
import {
  dotGridLayout, dotGridModel, type DotGridOrigin, type DotGridReveal,
} from './dotGrid';
import {toneColor} from '../dataviz/common';

export interface DotGridProps {
  frame: number;
  start: number;
  width: number;
  height: number;
  rows?: number;
  cols?: number;
  lit?: number;
  litIndices?: readonly number[];
  reveal?: DotGridReveal;
  origin?: DotGridOrigin;
  seed?: number;
  hollow?: readonly number[];
  questionIndices?: readonly number[];
  label?: string;
  format?: FormatPresetName | FormatSpec;
  theme?: Theme;
  style?: CSSProperties;
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** Plain-div dot matrix with a spring reveal; it intentionally uses no Glass or backdrop-filter per dot. */
export const DotGrid: React.FC<DotGridProps> = (props) => {
  const contextTheme = useTheme();
  const theme = props.theme ?? contextTheme;
  const {
    frame, start, width, height, rows, cols, lit, litIndices, reveal, origin, seed, hollow, questionIndices,
    label, format, style,
  } = props;
  if (!Number.isFinite(frame) || !Number.isFinite(start)) throw new RangeError('DotGrid: frame and start must be finite');
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new RangeError('DotGrid: width and height must be finite and positive');
  }
  const model = dotGridModel({rows, cols, lit, litIndices, reveal, origin, seed, hollow, questionIndices, start, label});
  const u = unit(theme);
  const countFont = Math.max(28 * u, Math.min(theme.type.title.size * u * 0.55, height * 0.1));
  const labelFont = Math.max(28 * u, countFont * 0.65);
  const labelHeight = countFont * 1.35 + space(theme, 4);
  const gridTop = labelHeight + space(theme, 2);
  const gap = space(theme, 2);
  const layout = dotGridLayout(model.rows, model.cols, {x: 0, y: gridTop, width, height: height - gridTop}, gap);
  const time = frame / theme.canvas.fps;
  const accent = toneColor(theme, 'accent');
  const neutral = rgba(theme.colors.text.tertiary, 0.24);
  const outline = rgba(theme.colors.text.tertiary, 0.64);
  const borderWidth = space(theme, 1) * 0.5;
  const questionFont = Math.max(28 * u, Math.min(layout.cellSize * 0.68, 36 * u));

  return (
    <div
      data-kit-role="hero"
      aria-label={`${model.litIndices.length} ${label ?? `of ${model.total}`} dots`}
      style={{position: 'relative', width, height, color: theme.colors.text.primary, ...style}}
    >
      <div data-kit-role="secondary" style={{position: 'absolute', left: 0, top: 0, width, height: labelHeight, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: space(theme, 2)}}>
        <NumberText
          frame={frame}
          start={start}
          duration={0.75}
          from={0}
          to={model.litIndices.length}
          format={format ?? 'int'}
          role="number"
          weight="bold"
          layout="reserve"
          fontSize={countFont}
          theme={theme}
        />
        <span style={{...textStyle(theme, 'body', {color: 'secondary', weight: 'bold'}), fontSize: labelFont, whiteSpace: 'nowrap'}}>
          {label ?? `of ${model.total}`}
        </span>
      </div>
      {layout.cells.map((cell) => {
        const isLit = model.litSet.has(cell.index);
        const isHollow = model.hollowSet.has(cell.index);
        const isQuestion = model.questionSet.has(cell.index);
        const revealAt = isLit ? model.revealAt[cell.index] ?? start : start;
        const progress = clamp01(iosSpring(time - revealAt, SPRING.SNAPPY));
        const pulse = isQuestion ? microEventAt(time, cell.index, 2.5, 0.3, model.total) : 0;
        const color = isLit ? accent : outline;
        return (
          <div
            key={cell.index}
            aria-hidden
            style={{
              position: 'absolute',
              left: cell.x,
              top: cell.y,
              width: cell.size,
              height: cell.size,
              boxSizing: 'border-box',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              border: `${borderWidth}px solid ${isHollow ? outline : color}`,
              borderRadius: radius(theme, 'pill'),
              background: isHollow ? 'transparent' : isLit ? accent : neutral,
              opacity: progress,
              transform: `scale(${progress * (1 + pulse * 0.08)})`,
              transformOrigin: 'center',
              color: theme.colors.text.primary,
            }}
          >
            {isQuestion ? <span style={{...textStyle(theme, 'body', {weight: 'bold'}), fontSize: questionFont, lineHeight: 1}}>?</span> : null}
          </div>
        );
      })}
    </div>
  );
};
