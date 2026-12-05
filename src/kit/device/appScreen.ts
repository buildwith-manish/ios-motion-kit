import type {FormatPresetName, FormatSpec} from '../text/format';
import type {Box} from './geometry';

export const APP_SCREEN_DEFAULT_CHAR_SECONDS = 0.045;
export const APP_SCREEN_MAX_FIELD_TYPING_SECONDS = 1.5;
export const APP_SCREEN_CURSOR_PERIOD_SECONDS = 1;
export const APP_SCREEN_MAX_FIELDS = 8;

export interface AppScreenField {
  label: string;
  value: string;
  /** Seconds from the composition start. */
  at: number;
}

export interface AppScreenResult {
  label: string;
  value: number;
  format?: FormatPresetName | FormatSpec;
  /** Seconds from the composition start. */
  at: number;
}

export interface AppScreenCapture {
  /** A path relative to `public/`, or an absolute URL. */
  src: string;
  /** Seconds from the recording start. */
  startFrom?: number;
}

export interface AppScreenLayoutRow extends Box {
  labelWidth: number;
}

export interface AppScreenLayout {
  padding: number;
  title: Box;
  fields: readonly AppScreenLayoutRow[];
  result: Box;
}

export interface AppScreenValidationIssue {
  path: string;
  message: string;
}

export type AppScreenContent =
  | {kind: 'mock'}
  | {kind: 'capture'; src: string; startFrom: number};

export interface TypedTextOptions {
  charSeconds?: number;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const pathAt = (prefix: string, path: string): string => prefix ? `${prefix}.${path}` : path;

const effectiveCharSeconds = (length: number, options: TypedTextOptions = {}): number => {
  const requested = options.charSeconds ?? APP_SCREEN_DEFAULT_CHAR_SECONDS;
  if (!Number.isFinite(requested) || requested <= 0) throw new RangeError('typedText: charSeconds must be positive finite seconds');
  return length > 0 ? Math.min(requested, APP_SCREEN_MAX_FIELD_TYPING_SECONDS / length) : requested;
};

/** Types one Unicode code point at a time; long fields speed up so the field finishes within 1.5 seconds. */
export const typedText = (value: string, time: number, at: number, options: TypedTextOptions = {}): string => {
  if (typeof value !== 'string' || !Number.isFinite(time) || !Number.isFinite(at)) {
    throw new RangeError('typedText: value must be text and time/at must be finite seconds');
  }
  if (time < at || value.length === 0) return '';
  const characters = Array.from(value);
  const charSeconds = effectiveCharSeconds(characters.length, options);
  const visible = Math.min(characters.length, Math.floor((time - at) / charSeconds) + 1);
  return characters.slice(0, visible).join('');
};

/** Deterministic 50% duty-cycle cursor blink with a one-second period. */
export const cursorOn = (time: number): boolean => {
  if (!Number.isFinite(time)) throw new RangeError('cursorOn: time must be finite seconds');
  if (time < 0) return false;
  return (time % APP_SCREEN_CURSOR_PERIOD_SECONDS) < APP_SCREEN_CURSOR_PERIOD_SECONDS / 2;
};

const typingCompleteAt = (value: string, at: number, options: TypedTextOptions = {}): number => {
  const length = Array.from(value).length;
  if (length === 0) return at;
  return at + effectiveCharSeconds(length, options) * length;
};

/** Cursor is visible only while the current field is typing and before the next field begins. */
export const fieldCursorOn = (time: number, field: AppScreenField, nextAt?: number, options: TypedTextOptions = {}): boolean => {
  if (!Number.isFinite(time) || !Number.isFinite(field.at) || (nextAt !== undefined && !Number.isFinite(nextAt))) {
    throw new RangeError('fieldCursorOn: times must be finite seconds');
  }
  if (time < field.at || time >= typingCompleteAt(field.value, field.at, options) || (nextAt !== undefined && time >= nextAt)) return false;
  return cursorOn(time - field.at);
};

/** Responsive layout for the app title, field rows and result card inside the screen box. */
export const appScreenLayout = (width: number, height: number, fieldCount: number): AppScreenLayout => {
  if (![width, height].every(Number.isFinite) || width <= 0 || height <= 0) {
    throw new RangeError('appScreenLayout: screen width and height must be positive finite numbers');
  }
  if (!Number.isInteger(fieldCount) || fieldCount < 1 || fieldCount > APP_SCREEN_MAX_FIELDS) {
    throw new RangeError(`appScreenLayout: fieldCount must be an integer from 1 to ${APP_SCREEN_MAX_FIELDS}`);
  }
  const padding = Math.min(width, height) * 0.08;
  const innerWidth = width - 2 * padding;
  const titleHeight = height * 0.12;
  const resultHeight = height * 0.17;
  const sectionGap = height * 0.035;
  const rowGap = height * 0.018;
  const title: Box = {x: padding, y: padding, w: innerWidth, h: titleHeight};
  const result: Box = {x: padding, y: height - padding - resultHeight, w: innerWidth, h: resultHeight};
  const fieldsTop = title.y + title.h + sectionGap;
  const fieldsBottom = result.y - sectionGap;
  const rowHeight = (fieldsBottom - fieldsTop - rowGap * (fieldCount - 1)) / fieldCount;
  if (!(rowHeight > 0)) throw new RangeError('appScreenLayout: not enough vertical room for fields and result');
  const fields = Array.from({length: fieldCount}, (_, index): AppScreenLayoutRow => ({
    x: padding,
    y: fieldsTop + index * (rowHeight + rowGap),
    w: innerWidth,
    h: rowHeight,
    labelWidth: innerWidth * 0.42,
  }));
  return {padding, title, fields, result};
};

/** Selects the mock screen or a recording replacement; `startFrom` is seconds, default 0. */
export const appScreenContent = (capture?: AppScreenCapture): AppScreenContent => {
  if (capture === undefined) return {kind: 'mock'};
  if (!capture || typeof capture.src !== 'string' || !capture.src.trim()) {
    throw new RangeError('appScreenContent: capture.src must be a non-empty path or URL');
  }
  const startFrom = capture.startFrom ?? 0;
  if (!Number.isFinite(startFrom) || startFrom < 0) throw new RangeError('appScreenContent: capture.startFrom must be non-negative seconds');
  return {kind: 'capture', src: capture.src, startFrom};
};

/** Validates the appScreen-only fields and returns project-ready paths. */
export const appScreenValidationIssues = (input: unknown, prefix = '', duration?: number): AppScreenValidationIssue[] => {
  if (!isRecord(input)) return [];
  const issues: AppScreenValidationIssue[] = [];
  const add = (path: string, message: string): void => {
    issues.push({path: pathAt(prefix, path), message});
  };
  if (input.object !== 'appScreen') {
    for (const field of ['fields', 'result', 'capture'] as const) {
      if (input[field] !== undefined) add('object', `${field} requires object: appScreen`);
    }
    return issues;
  }
  if (typeof input.title !== 'string' || !input.title.trim()) add('title', 'title must be non-empty text');
  const fields = input.fields;
  if (!Array.isArray(fields) || fields.length < 1 || fields.length > APP_SCREEN_MAX_FIELDS) {
    add('fields', `appScreen needs 1 to ${APP_SCREEN_MAX_FIELDS} field rows`);
  } else {
    let previousAt = -Infinity;
    fields.forEach((raw, index) => {
      const path = `fields[${index}]`;
      if (!isRecord(raw)) {
        add(path, 'field must be an object');
        return;
      }
      if (typeof raw.label !== 'string' || !raw.label.trim()) add(`${path}.label`, 'label must be non-empty text');
      if (typeof raw.value !== 'string' || !raw.value.length) add(`${path}.value`, 'value must be non-empty text');
      if (!finite(raw.at) || raw.at < 0 || (duration !== undefined && raw.at >= duration)) {
        add(`${path}.at`, 'at must be non-negative seconds inside the scene');
      } else {
        if (raw.at < previousAt) add(`${path}.at`, 'field times must be in ascending order');
        previousAt = raw.at;
      }
    });
  }

  const result = input.result;
  if (!isRecord(result)) {
    add('result', 'result must provide a label, numeric value and at time');
  } else {
    if (typeof result.label !== 'string' || !result.label.trim()) add('result.label', 'label must be non-empty text');
    if (!finite(result.value)) add('result.value', 'value must be a finite number');
    if (!finite(result.at) || result.at < 0 || (duration !== undefined && result.at >= duration)) {
      add('result.at', 'at must be non-negative seconds inside the scene');
    } else if (Array.isArray(fields) && fields.length > 0) {
      const last = fields[fields.length - 1];
      if (isRecord(last) && typeof last.value === 'string' && finite(last.at)) {
        if (result.at < typingCompleteAt(last.value, last.at)) add('result.at', 'result must begin after the final field finishes typing');
      }
    }
  }

  const capture = input.capture;
  if (capture !== undefined) {
    if (!isRecord(capture) || typeof capture.src !== 'string' || !capture.src.trim()) {
      add('capture.src', 'src must be a non-empty path or URL');
    } else if (capture.startFrom !== undefined && (!finite(capture.startFrom) || capture.startFrom < 0)) {
      add('capture.startFrom', 'startFrom must be non-negative seconds');
    }
  }
  return issues;
};
