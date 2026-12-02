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

/** True when the scene uses any of the optional "worth after adjusting" fields. Old data files do not, and render as before. */
export const hasValueShiftExtras = (s: Pick<ValueChangeSceneData, 'place' | 'reason' | 'subtitle' | 'worth' | 'adjustments'>): boolean =>
  !!(s.place || s.reason || s.subtitle || s.worth || s.adjustments?.length);

/** Values the scene prints, for one shared unit: from, to, the size of the change when the worth line uses it, and each adjustment. */
export const shiftValues = (s: Pick<ValueChangeSceneData, 'from' | 'to' | 'worth' | 'adjustments'>): number[] => [
  s.from, s.to,
  ...(s.worth?.includes('{delta}') ? [Math.abs(s.to - s.from)] : []),
  ...(s.adjustments ?? []).map((a: ValueChangeAdjustment) => Math.abs(a.amount)),
];

/** Absolute second each part enters. Times follow the scene start; the roll and the chip keep the timing they always had. */
export interface ValueShiftTimeline {
  pin: number;
  rollAt: number;
  rollFor: number;
  landed: number;
  chip: number;
  worth: number;
  adjustments: number[];
  /** Second the last part has landed. */
  end: number;
}

export const valueShiftTimeline = (s: Pick<ValueChangeSceneData, 'worth' | 'adjustments'>, start = 0): ValueShiftTimeline => {
  const rollAt = start + 0.8;
  const rollFor = 1.4;
  const landed = rollAt + rollFor;
  const chip = landed + 0.15;
  const worth = chip + 0.2;
  const first = s.worth ? worth + 0.2 : chip + 0.2;
  const adjustments = (s.adjustments ?? []).map((_, i) => first + i * 0.14);
  return {pin: start + 0.3, rollAt, rollFor, landed, chip, worth, adjustments, end: Math.max(chip, s.worth ? worth : 0, ...adjustments)};
};
