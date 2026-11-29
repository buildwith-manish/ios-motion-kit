import {describe, expect, it} from 'vitest';
import {INTER_700, measureText} from '../../src/kit/text/metrics';
import {breakLines, emphasisBoxWidth, emphasisState, lineMaskState, lineStarts, swapProgress, swapState, swapWidth, weightLadder} from '../../src/kit/text/kineticMath';

describe('breakLines', () => {
  const o = {fontSize: 96, maxWidth: 700, metrics: INTER_700, tracking: -0.02};
  const lines = breakLines('Premium motion starts with one clean line at a time', o);
  it('breaks from the width table and keeps every word', () => {
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join(' ')).toBe('Premium motion starts with one clean line at a time');
    for (const l of lines) expect(measureText(l, 96, INTER_700, -0.02)).toBeLessThanOrEqual(700 * 1.03 + 1);
  });
  it('is deterministic and honours forced breaks', () => {
    expect(breakLines('Premium motion starts with one clean line at a time', o)).toEqual(lines);
    expect(breakLines('a\nb', {...o, maxWidth: 4000})).toEqual(['a', 'b']);
  });
});

describe('line mask', () => {
  const o = {start: 1, gap: 0.12, response: 0.5, rise: 100};
  it('staggers by line and settles', () => {
    expect(lineStarts(3, 1, 0.12)).toEqual([1, 1.12, 1.24]);
    expect(lineMaskState(0.5, 0, o).y).toBe(100);
    expect(lineMaskState(1.2, 0, o).y).toBeLessThan(lineMaskState(1.2, 2, o).y);
    expect(lineMaskState(4, 2, o).y).toBeCloseTo(0, 1);
  });
});

describe('swap', () => {
  it('endpoints are exact and progress is monotonic', () => {
    expect(swapProgress(0.5, 1, 0.7)).toBe(0);
    expect(swapProgress(1.7, 1, 0.7)).toBe(1);
    let prev = 0;
    for (let i = 0; i <= 100; i++) {
      const p = swapProgress(1 + (0.7 * i) / 100, 1, 0.7);
      expect(p).toBeGreaterThanOrEqual(prev);
      prev = p;
    }
    const a = swapState(0, 30);
    const b = swapState(1, 30);
    expect([a.out.opacity, a.in.opacity, a.in.y]).toEqual([1, 0, 30]);
    expect([b.out.opacity, b.in.opacity, b.in.y]).toEqual([0, 1, 0]);
  });
  it('container width matches both ends (no jump)', () => {
    const w0 = swapWidth(0, '$43.8K', '12% less', 120, INTER_700, -0.02);
    expect(w0).toBeCloseTo(measureText('$43.8K', 120, INTER_700, -0.02));
    expect(swapWidth(1, '$43.8K', '12% less', 120, INTER_700, -0.02)).toBeCloseTo(measureText('12% less', 120, INTER_700, -0.02));
  });
});

describe('emphasis', () => {
  it('never exceeds the cap and settles at the final scale and heaviest weight', () => {
    let max = 0;
    for (let i = 0; i <= 400; i++) max = Math.max(max, emphasisState(i / 100, 0, {bounce: 0.4, scaleTo: 1.12, cap: 1.14}).scale);
    expect(max).toBeLessThanOrEqual(1.14);
    const end = emphasisState(10, 0, {scaleTo: 1.12});
    expect(end.scale).toBeCloseTo(1.12, 2);
    expect(end.weightIndex).toBe(3);
    expect(emphasisState(-1, 0).scale).toBe(1);
  });
  it('is fps independent', () => {
    for (const t of [0.1, 0.35, 0.8]) {
      const a = emphasisState(Math.round(t * 60) / 60, 0);
      const b = emphasisState(Math.round(t * 30) / 30, 0);
      const exact = emphasisState(t, 0);
      expect(Math.abs(a.scale - exact.scale)).toBeLessThan(0.01);
      expect(Math.abs(b.scale - exact.scale)).toBeLessThan(0.03);
    }
    expect(swapProgress(30 / 30, 0.5, 0.7)).toBe(swapProgress(60 / 60, 0.5, 0.7));
  });
  it('ladder and reserved width', () => {
    expect(weightLadder({regular: 600, bold: 700})).toEqual([400, 500, 600, 700]);
    expect(emphasisBoxWidth('bigger', 72, INTER_700)).toBeGreaterThan(0);
  });
});
