import {describe, expect, it} from 'vitest';
import {sharedElement} from '../../src/kit/morph/sharedElement';
import {morphAt, resolveMorphLink} from '../../src/kit/morph/link';
import {layoutSceneSequence} from '../../src/kit/scenes/sequence';
import type {SceneDefinition} from '../../src/kit/scenes/types';

const from = {x: 100, y: 200, width: 300, height: 400, radius: 40};
const to = {x: 0, y: 0, width: 1920, height: 1080, radius: 0};
const at = (frame: number, extra = {}) => sharedElement({from, to, frame, fps: 60, start: 1, duration: 0.8, ...extra});

describe('sharedElement', () => {
  it('hits endpoints exactly', () => {
    expect(at(0).rect).toEqual(from);
    expect(at(60).rect).toEqual(from);
    expect(at(60 + 48).rect).toEqual(to);
    expect(at(500).progress).toBe(1);
  });
  it('is monotonic for spring and ease', () => {
    for (const curve of ['spring', 'ease'] as const) {
      let prev = -1;
      for (let f = 0; f <= 120; f++) {
        const s = at(f, {spring: {curve}});
        expect(s.progress).toBeGreaterThanOrEqual(prev);
        expect(s.rect.width).toBeGreaterThanOrEqual(from.width);
        prev = s.progress;
      }
    }
  });
  it('is deterministic', () => {
    expect(at(77)).toEqual(at(77));
  });
  it('transform lands the from box on the rect', () => {
    const s = at(80);
    expect(s.sx * from.width).toBeCloseTo(s.rect.width);
    expect(s.tx + from.x).toBeCloseTo(s.rect.x);
  });
});

describe('scene morph link', () => {
  const m = {id: 'a', fromRect: from, toRect: from};
  const scenes = [
    {id: 's1', type: 'hook', duration: 3, title: 'x', morph: m},
    {id: 's2', type: 'hook', duration: 3, title: 'y', morph: {id: 'a', fromRect: from, toRect: to}},
  ] as SceneDefinition[];
  const {placements} = layoutSceneSequence(scenes, {transitionDuration: 0.8});
  it('links by id only', () => {
    expect(resolveMorphLink(m, {...m, id: 'b'})).toBeUndefined();
    expect(resolveMorphLink(m, scenes[1].morph as never)?.to).toEqual(to);
  });
  it('rests at ends and morphs in the overlap', () => {
    const t = placements[0].transition!;
    expect(morphAt(placements, 0, 60)?.state.rect).toEqual(from);
    const mid = morphAt(placements, Math.round((t.start + t.duration / 2) * 60), 60)!;
    expect(mid.state.progress).toBeGreaterThan(0);
    expect(mid.state.progress).toBeLessThan(1);
    expect(morphAt(placements, Math.round((placements[1].end - 0.1) * 60), 60)?.state.rect).toEqual(to);
  });
});
