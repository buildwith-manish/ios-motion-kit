import {describe, expect, it} from 'vitest';
import {CHART_SKINS, deltaMarkText, deltaPattern, isChartSkin, patternFor, PATTERNS, skinSpec, skinThickness, validateChartSkin} from '../../src/kit/charts/skins';
import {validNames, unknownNameMessage} from '../../src/kit/project/registries';

describe('chart skins', () => {
  it('lists the five skins and registers them', () => {
    expect([...CHART_SKINS]).toEqual(['glass', 'flat', 'outline', 'gradient', 'minimal']);
    expect(validNames('skin')).toEqual([...CHART_SKINS]);
  });

  it('validates names with a file: path: message error listing valid values', () => {
    expect(validateChartSkin('video.project.json', 'scenes[0].skin', undefined)).toBeUndefined();
    expect(validateChartSkin('video.project.json', 'scenes[0].skin', 'flat')).toBeUndefined();
    const msg = validateChartSkin('video.project.json', 'scenes[0].skin', 'neon');
    expect(msg).toBe('video.project.json: scenes[0].skin: unknown skin "neon" (valid: glass, flat, outline, gradient, minimal)');
    expect(unknownNameMessage('skin', 'neon')).toContain('valid: glass, flat, outline, gradient, minimal');
    expect(isChartSkin(3)).toBe(false);
  });

  it('every skin has sane numbers', () => {
    for (const s of CHART_SKINS) {
      const k = skinSpec(s);
      expect(k.fillOpacity).toBeGreaterThan(0);
      expect(k.fillOpacity).toBeLessThanOrEqual(1);
      expect(k.thickness).toBeGreaterThan(0);
      expect(k.thickness).toBeLessThanOrEqual(1);
      expect(k.lineScale).toBeGreaterThan(0);
    }
    expect(skinSpec('outline').edgeOpacity).toBe(1);
    expect(skinSpec('minimal').thickness).toBeLessThan(0.5);
  });

  it('skinThickness keeps geometry without a skin and respects the minimum', () => {
    expect(skinThickness(100, undefined, 3)).toBe(100);
    expect(skinThickness(100, 'flat', 3)).toBe(100);
    expect(skinThickness(100, 'minimal', 3)).toBeCloseTo(22);
    expect(skinThickness(8, 'minimal', 6)).toBe(6);
    expect(skinThickness(4, 'minimal', 6)).toBe(4);
  });

  it('patterns cycle and gain / loss are separable without colour', () => {
    expect(patternFor(0)).toBe('none');
    expect(patternFor(PATTERNS.length)).toBe('none');
    expect(patternFor(-1)).toBe(PATTERNS[PATTERNS.length - 1]);
    expect(deltaPattern('gain')).not.toBe(deltaPattern('loss'));
    expect(deltaMarkText(5)).toBe('▲ ');
    expect(deltaMarkText(-5)).toBe('▼ ');
    expect(deltaMarkText(0)).toBe('– ');
  });
});
