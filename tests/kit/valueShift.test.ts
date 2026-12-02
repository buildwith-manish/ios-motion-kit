import {describe, expect, it} from 'vitest';
import {layoutSceneSequence} from '../../src/kit/scenes/sequence';
import {fillWorth, shiftTone, valueShiftSubtitle, validateValueChange} from '../../src/kit/scenes/valueShift';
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
