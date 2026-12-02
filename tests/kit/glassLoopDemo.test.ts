import {describe, expect, it} from 'vitest';
import {GLASS_LOOP_PERIODS, GLASS_LOOP_SCENE_SECONDS, glassLoopSceneState} from '../../src/kit/demo/GlassLoopDemo';
import {loopLengthCheck, loopSeam} from '../../src/kit/qa/loop';

describe('GlassLoopDemo loop scene', () => {
  for (const fps of [30, 60]) {
    it(`loops cleanly at ${fps} fps`, () => {
      expect(loopLengthCheck(Object.values(GLASS_LOOP_PERIODS), GLASS_LOOP_SCENE_SECONDS, fps).clean).toBe(true);
      expect(loopSeam((f) => glassLoopSceneState(f, fps), GLASS_LOOP_SCENE_SECONDS * fps).clean).toBe(true);
    });
  }
  it('items are out of phase', () => {
    const s = glassLoopSceneState(7, 30);
    expect(new Set(s.filter((_, i) => i % 3 === 0).map((v) => v.toFixed(4))).size).toBeGreaterThan(1);
  });
});
