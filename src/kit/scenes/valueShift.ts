/** Pure helpers for the valueChange scene ("what an amount is worth after adjusting"): validation, copy and tone. No time input. */
import {formatNumber, type FormatPresetName, type FormatSpec} from '../text/format';
import type {SceneDefinition, ValueChangeAdjustment, ValueChangeSceneData} from './types';

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const text = (s: unknown): s is string => typeof s === 'string' && s.trim().length > 0;

export const MAX_VALUE_ADJUSTMENTS = 3;

const bad = (scene: {id?: unknown}, what: string): never => {
  throw new RangeError(`Scene "${String(scene.id)}" (valueChange): ${what}`);
};

/** Throws a RangeError that names the scene and the field. Called from layoutSceneSequence, so bad data fails before any frame renders. */
export const validateValueChange = (scene: SceneDefinition): void => {
  if (scene.type !== 'valueChange') return;
  const s = scene as ValueChangeSceneData;
  if (!text(s.title)) bad(s, 'title is required');
  if (!text(s.label)) bad(s, 'label is required');
  if (!finite(s.from)) bad(s, `from must be a finite number (got ${String(s.from)})`);
  if (!finite(s.to)) bad(s, `to must be a finite number (got ${String(s.to)})`);
  for (const key of ['place', 'reason', 'subtitle', 'worth'] as const) {
    const v = s[key];
    if (v !== undefined && !text(v)) bad(s, `${key} must be a non-empty string when given`);
  }
  if (s.pin !== undefined && typeof s.pin !== 'boolean') bad(s, 'pin must be true or false');
  if (s.pin === true && !text(s.place)) bad(s, 'pin needs a place');
  if (s.adjustments !== undefined) {
    if (!Array.isArray(s.adjustments) || s.adjustments.length < 1 || s.adjustments.length > MAX_VALUE_ADJUSTMENTS) {
      bad(s, `adjustments needs 1 to ${MAX_VALUE_ADJUSTMENTS} entries (got ${Array.isArray(s.adjustments) ? s.adjustments.length : typeof s.adjustments})`);
    }
    s.adjustments.forEach((a, i) => {
      if (!text(a?.label)) bad(s, `adjustments[${i}].label is required`);
      if (!finite(a?.amount)) bad(s, `adjustments[${i}].amount must be a finite number (got ${String(a?.amount)})`);
    });
  }
};

/** Subtitle: `subtitle` wins; else "reason · place" from whichever are set; else undefined. */
export const valueShiftSubtitle = (s: Pick<ValueChangeSceneData, 'subtitle' | 'place' | 'reason'>): string | undefined => {
  if (s.subtitle) return s.subtitle;
  const parts = [s.reason, s.place].filter((p): p is string => !!p);
  return parts.length ? parts.join(' \u00b7 ') : undefined;
};

/** Fills `{from}`, `{to}`, `{delta}` in the worth line. `spec` should be the scene's consistent format. */
export const fillWorth = (template: string, from: number, to: number, spec: FormatPresetName | FormatSpec): string =>
  template
    .replace(/\{from\}/g, formatNumber(from, spec))
    .replace(/\{to\}/g, formatNumber(to, spec))
    .replace(/\{delta\}/g, formatNumber(Math.abs(to - from), spec));

export type ShiftTone = 'positive' | 'negative' | 'tertiary';

/** Tone of a signed change. `invert`: lower is better, so a drop is positive. Zero is neutral. */
export const shiftTone = (amount: number, invert?: boolean): ShiftTone => {
  if (amount === 0) return 'tertiary';
  return (amount > 0) !== !!invert ? 'positive' : 'negative';
};

/** Values the scene prints, for one shared unit: from, to, the size of the change and each adjustment. */
export const shiftValues = (s: Pick<ValueChangeSceneData, 'from' | 'to' | 'adjustments'>): number[] => [
  s.from, s.to, Math.abs(s.to - s.from), ...(s.adjustments ?? []).map((a: ValueChangeAdjustment) => Math.abs(a.amount)),
];
