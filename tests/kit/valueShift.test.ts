import {describe, expect, it} from 'vitest';
import {layoutSceneSequence} from '../../src/kit/scenes/sequence';
import {adjustmentIdle, fillWorth, idleShift, VALUE_SHIFT_IDLE, hasValueShiftExtras, shiftTone, shiftValues, valueShiftSubtitle, valueShiftTimeline, validateValueChange} from '../../src/kit/scenes/valueShift';
import type {SceneDefinition, ValueChangeSceneData} from '../../src/kit/scenes/types';

const base: ValueChangeSceneData = {id: 'v', type: 'valueChange', duration: 6, title: 'T', label: 'L', from: 50000, to: 43800};
const check = (extra: Record<string, unknown>) => validateValueChange({...base, ...extra} as SceneDefinition);

describe('valueChange validation', () => {
  it('accepts an old-style scene and a full one', () => {
    expect(() => check({})).not.toThrow();
    expect(() => check({place: 'Hubballi', reason: 'after rent', worth: '{delta} less', pin: true, adjustments: [{label: 'Rent', amount: -4000}, {label: 'Tax', amount: -2200}]})).not.toThrow();
  });
  it('ignores other scene types', () => {
    expect(() => validateValueChange({id: 'x', type: 'hook', duration: 3, title: 'a'})).not.toThrow();
  });
  it('rejects NaN and missing numbers with the scene id and field', () => {
    expect(() => check({from: NaN})).toThrow(/Scene "v" \(valueChange\): from must be a finite number/);
    expect(() => check({to: undefined})).toThrow(/to must be a finite number/);
    expect(() => check({to: Infinity})).toThrow(RangeError);
  });
  it('rejects bad adjustments', () => {
    expect(() => check({adjustments: []})).toThrow(/1 to 3 entries/);
    expect(() => check({adjustments: [1, 2, 3, 4].map((n) => ({label: `a${n}`, amount: n}))})).toThrow(/1 to 3 entries/);
    expect(() => check({adjustments: [{label: 'Rent', amount: NaN}]})).toThrow(/adjustments\[0\]\.amount/);
    expect(() => check({adjustments: [{label: ' ', amount: 1}]})).toThrow(/adjustments\[0\]\.label/);
  });
  it('rejects blank text and a pin without a place', () => {
    expect(() => check({place: ' '})).toThrow(/place must be a non-empty string/);
    expect(() => check({pin: true})).toThrow(/pin needs a place/);
  });
  it('runs inside layoutSceneSequence before any frame', () => {
    expect(() => layoutSceneSequence([{...base, from: NaN}])).toThrow(/from must be a finite number/);
    expect(layoutSceneSequence([base]).duration).toBe(6);
  });
});

describe('valueChange copy and tone', () => {
  it('builds the subtitle from reason and place, or takes the explicit one', () => {
    expect(valueShiftSubtitle({reason: 'after rent', place: 'Hubballi'})).toBe('after rent \u00b7 Hubballi');
    expect(valueShiftSubtitle({place: 'Hubballi'})).toBe('Hubballi');
    expect(valueShiftSubtitle({subtitle: 'Custom', place: 'x'})).toBe('Custom');
    expect(valueShiftSubtitle({})).toBeUndefined();
  });
  it('fills the worth placeholders', () => {
    expect(fillWorth('{from} is now {to}: {delta} less', 50000, 43800, 'usd')).toBe('$50,000 is now $43,800: $6,200 less');
  });
  it('picks gain and loss tones, flipped by invert', () => {
    expect(shiftTone(5)).toBe('positive');
    expect(shiftTone(-5)).toBe('negative');
    expect(shiftTone(-5, true)).toBe('positive');
    expect(shiftTone(0)).toBe('tertiary');
  });
});

describe('valueChange timeline and values', () => {
  it('keeps the old roll and chip timing and puts new parts after the landing', () => {
    const t = valueShiftTimeline({adjustments: [{label: 'a', amount: 1}, {label: 'b', amount: 2}, {label: 'c', amount: 3}], worth: 'x'}, 10);
    expect(t.rollAt).toBeCloseTo(10.8);
    expect(t.landed).toBeCloseTo(12.2);
    expect(t.chip).toBeCloseTo(12.35);
    expect(t.worth).toBeGreaterThan(t.chip);
    expect(t.adjustments[0]).toBeGreaterThan(t.worth);
    expect(t.adjustments[2] - t.adjustments[1]).toBeCloseTo(0.14);
    expect(t.end).toBe(t.adjustments[2]);
  });
  it('is a pure function of its input', () => {
    expect(valueShiftTimeline({}, 2)).toEqual(valueShiftTimeline({}, 2));
  });
  it('detects old-style scenes', () => {
    expect(hasValueShiftExtras(base)).toBe(false);
    expect(hasValueShiftExtras({...base, place: 'X'})).toBe(true);
  });
  it('shares one unit across from, to, delta (only if used) and adjustments', () => {
    expect(shiftValues(base)).toEqual([50000, 43800]);
    expect(shiftValues({...base, worth: '{delta}', adjustments: [{label: 'a', amount: -900}]})).toEqual([50000, 43800, 6200, 900]);
  });
});

describe('valueChange idle loop and duration', () => {
  it('is zero before the landing, ramps in, and stays within [-1, 1]', () => {
    expect(idleShift(1, 2.2, 3.6, 0.7)).toBe(0);
    expect(idleShift(2.5, 2.2, 3.6, 0.7)).toBe(0);
    for (let t = 2; t < 20; t += 0.1) expect(Math.abs(idleShift(t, 2.2, 3.6, 0.7))).toBeLessThanOrEqual(1);
  });
  it('gives every element its own phase so they never move in sync', () => {
    const t = 5;
    const values = [VALUE_SHIFT_IDLE.pin, VALUE_SHIFT_IDLE.number, VALUE_SHIFT_IDLE.chip, VALUE_SHIFT_IDLE.worth, adjustmentIdle(0), adjustmentIdle(1), adjustmentIdle(2)]
      .map(([period, offset]) => idleShift(t, 2.2, period, offset).toFixed(4));
    expect(new Set(values).size).toBe(values.length);
  });
  it('is a pure function of time', () => {
    expect(idleShift(7.3, 2.2, 4.4, 1.9)).toBe(idleShift(7.3, 2.2, 4.4, 1.9));
  });
  it('rejects a scene too short for its optional parts, but not an old-style one', () => {
    expect(() => check({place: 'X', worth: 'w', adjustments: [{label: 'a', amount: 1}], duration: 3})).toThrow(/too short for its parts; needs at least/);
    expect(() => check({duration: 3})).not.toThrow();
  });
});
