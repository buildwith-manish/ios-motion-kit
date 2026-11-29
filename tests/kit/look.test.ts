import {describe, expect, it} from 'vitest';
import {createTheme} from '../../src/kit/tokens/createTheme';
import {midnight, light, mono} from '../../src/kit/tokens/themes';
import {applyGrade, DEFAULT_LOOK, glassAngleDeg, gradeMatrix, lightPosition, lookedElevation, lookOf, looks, shadowOffset} from '../../src/kit/tokens/look';
import {glassStyle} from '../../src/kit/glass/glassStyle';
import {contrastTable, parseColor, ratio} from '../../src/kit/tokens/contrast';

const pay = createTheme({name: 'payRanked', look: looks.payRanked});

describe('defaults unchanged without look', () => {
  it('elevation is the same object and glass keeps 135deg', () => {
    for (const th of [midnight, light, mono]) {
      expect(lookedElevation(th, 'e3')).toBe(th.elevation!.e3);
      const g = glassStyle(th, 'card');
      expect(String(g.surface.background)).toContain('linear-gradient(135deg');
      expect(String(g.rim.background)).toContain('linear-gradient(135deg');
    }
    expect(midnight.look).toBeUndefined();
    expect(lookOf(midnight)).toEqual(DEFAULT_LOOK);
  });
  it('a look at the default angle keeps the 135deg glass gradient', () => {
    expect(String(glassStyle(pay, 'card').surface.background)).toContain('135deg');
    expect(glassAngleDeg(DEFAULT_LOOK)).toBe(135);
  });
});

describe('shadowOffset', () => {
  it('falls away from the light', () => {
    const tl = shadowOffset({angleDeg: 315, elevationDeg: 55}, 10);
    expect(tl.x).toBeGreaterThan(0);
    expect(tl.y).toBeGreaterThan(10);
    const tr = shadowOffset({angleDeg: 45, elevationDeg: 55}, 10);
    expect(tr.x).toBeCloseTo(-tl.x, 3);
  });
  it('overhead light keeps the shadow straight down; lower light throws further', () => {
    expect(shadowOffset({angleDeg: 315, elevationDeg: 90}, 10).x).toBeCloseTo(0, 1);
    expect(Math.abs(shadowOffset({angleDeg: 315, elevationDeg: 30}, 10).x)).toBeGreaterThan(Math.abs(shadowOffset({angleDeg: 315, elevationDeg: 70}, 10).x));
  });
  it('softness scales blur per elevation and e0 stays flat', () => {
    const e2 = lookedElevation(pay, 'e2')!, base = pay.elevation!.e2;
    expect(e2.shadows[0].blur).toBeCloseTo(base.shadows[0].blur * 1.25, 2);
    expect(lookedElevation(pay, 'e0')!.shadows).toEqual([]);
    expect(e2.shadows[0].x).toBeGreaterThan(0);
  });
});

describe('gradeMatrix', () => {
  it('is the identity for the default grade', () => {
    expect(gradeMatrix(DEFAULT_LOOK.grade)).toEqual([1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0]);
  });
  it('saturation 0 gives equal luma rows; tint shifts cool', () => {
    const m = gradeMatrix({...DEFAULT_LOOK.grade, saturation: 0});
    expect(m.slice(0, 3)).toEqual(m.slice(5, 8));
    const t = gradeMatrix(looks.payRanked.grade);
    expect(t.length).toBe(20);
    const [r, g, b] = applyGrade([128, 128, 128], {...DEFAULT_LOOK.grade, tint: '#B8C8E0', tintAmount: 0.6});
    expect(b).toBeGreaterThan(r);
    expect(g).toBeGreaterThanOrEqual(r);
  });
  it('lightPosition: key top-left, rim behind', () => {
    const k = lightPosition({angleDeg: 315, elevationDeg: 55}, 7, 'key');
    expect(k[0]).toBeLessThan(0); expect(k[1]).toBeGreaterThan(0); expect(k[2]).toBeGreaterThan(0);
    expect(lightPosition({angleDeg: 315, elevationDeg: 55}, 7, 'rim')[2]).toBeLessThan(0);
  });
});

describe('payRanked contrast', () => {
  it('token contrast table still passes', () => {
    expect(contrastTable(pay).filter((r) => !r.pass)).toEqual([]);
  });
  it('text keeps 4.5:1 on the base and deep backgrounds after the grade', () => {
    const g = lookOf(pay).grade;
    for (const role of ['primary', 'secondary'] as const) {
      for (const bg of ['base', 'deep'] as const) {
        const fg = applyGrade(parseColor(pay.colors.text[role]).rgb, g);
        const b = applyGrade(parseColor(pay.colors.background[bg]).rgb, g);
        expect(ratio(fg, b)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
