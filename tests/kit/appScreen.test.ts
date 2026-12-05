import {describe, expect, it} from 'vitest';
import {appScreenContent, appScreenLayout, cursorOn, fieldCursorOn, typedText} from '../../src/kit/device/appScreen';
import {deviceGeometry} from '../../src/kit/device/geometry';

describe('typedText', () => {
  it('reveals a deterministic substring at several seconds-based times', () => {
    expect(typedText('Total', 0.09, 0.1)).toBe('');
    expect(typedText('Total', 0.1, 0.1)).toBe('T');
    expect(typedText('Total', 0.19, 0.1)).toBe('Tot');
    expect(typedText('Total', 0.4, 0.1)).toBe('Total');
  });

  it('caps a long field so it finishes within 1.5 seconds', () => {
    const value = 'x'.repeat(80);
    expect(typedText(value, 1.5, 0)).toBe(value);
  });
});

describe('app screen timing', () => {
  it('blinks deterministically with a one-second period and hides a completed field cursor', () => {
    expect(cursorOn(0.2)).toBe(true);
    expect(cursorOn(0.7)).toBe(false);
    expect(cursorOn(1.2)).toBe(cursorOn(0.2));
    expect(fieldCursorOn(0.04, {label: 'Total', value: 'abc', at: 0})).toBe(true);
    expect(fieldCursorOn(0.14, {label: 'Total', value: 'abc', at: 0})).toBe(false);
    expect(fieldCursorOn(0.08, {label: 'Total', value: 'abcdef', at: 0}, 0.07)).toBe(false);
  });

  it('uses a recording in place of the mock when capture is set', () => {
    expect(appScreenContent()).toEqual({kind: 'mock'});
    expect(appScreenContent({src: 'screen.mp4', startFrom: 1.25})).toEqual({kind: 'capture', src: 'screen.mp4', startFrom: 1.25});
  });
});

describe('appScreenLayout', () => {
  it('fits every field and the result inside the device geometry screen', () => {
    const screen = deviceGeometry(844).screen;
    const layout = appScreenLayout(screen.w, screen.h, 4);
    const boxes = [layout.title, ...layout.fields, layout.result];
    for (const box of boxes) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.w).toBeLessThanOrEqual(screen.w + 1e-8);
      expect(box.y + box.h).toBeLessThanOrEqual(screen.h + 1e-8);
    }
  });
});
