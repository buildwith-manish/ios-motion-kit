import {describe, expect, it} from 'vitest';
import {
  CALM_SUBSTITUTE, CAMERA_MOVES, CANVAS, TRANSITION_KINDS, auditTransition, cameraMovePlan, checkEpisode, compileEpisode, createTheme, defaultDirection,
  defaultTierFor, defaultTransitionFor, effectiveTransition, getTransition, layoutSceneSequence, rackFocusBlur, sceneTierOf, unknownNameMessage, validNames,
  validateMotionOptions, washAt, STYLE_PACKS, themeFromPack,
} from '../../src/kit';
import type {SceneDefinition, TransitionKind} from '../../src/kit';
import manifest from '../../src/kit/project/sample/data.manifest.json';

const NEW_KINDS: TransitionKind[] = ['fadeThroughColor', 'cardFlip', 'numberMorph', 'slideParallax'];
const ctx = {file: 'video.project.json', manifest: manifest as never};
const project = (scenes: unknown[]) => ({version: 1, name: 'x', format: 'long', look: 'ocean', scenes});
const hook = (extra: Record<string, unknown>) => ({id: 'h1', type: 'hook', duration: 4, props: {title: 'Hi'}, ...extra});
const scenes = (extra: Partial<SceneDefinition>[]): SceneDefinition[] => extra.map((e, i) => ({id: `s${i}`, type: 'hook', title: 'T', duration: 4, ...e}) as SceneDefinition);

describe('transition registry', () => {
  it('has 10 kinds, 4 of them new, all in the project registry', () => {
    expect(TRANSITION_KINDS).toHaveLength(10);
    for (const k of NEW_KINDS) expect(TRANSITION_KINDS).toContain(k);
    expect(validNames('transition')).toEqual([...TRANSITION_KINDS]);
    expect(validNames('camera')).toEqual([...CAMERA_MOVES]);
    expect(unknownNameMessage('transition', 'spin')).toContain('valid: push, blurDissolve');
    expect(unknownNameMessage('transition', 'cardFlip')).toBeUndefined();
  });
});

describe('transition audit: every kind, tier, canvas and fps', () => {
  for (const kind of TRANSITION_KINDS) {
    for (const tier of ['normal', 'calm'] as const) {
      it(`${kind} / ${tier}`, () => {
        for (const canvas of [CANVAS.landscape30, CANVAS.vertical30, CANVAS.landscape60, CANVAS.vertical60]) {
          const r = auditTransition({kind, tier, fps: canvas.fps, width: canvas.width, height: canvas.height, duration: 0.8});
          expect(r.violations, `${kind} ${tier} ${canvas.width}x${canvas.height}@${canvas.fps}`).toEqual([]);
        }
      });
    }
  }
  it('every direction works for the new kinds', () => {
    for (const kind of NEW_KINDS) for (const direction of ['left', 'right', 'up', 'down'] as const) {
      expect(auditTransition({kind, direction, fps: 30, width: 1920, height: 1080, duration: 0.7}).violations).toEqual([]);
    }
  });
});

describe('new transition personalities', () => {
  const c = {width: 1920, height: 1080, direction: 'left' as const};
  it('fadeThroughColor: wash peaks mid-way and is 0 at both ends; scenes never overlap visibly', () => {
    const fn = getTransition('fadeThroughColor');
    expect(fn(0, c).wash).toBe(0);
    expect(fn(1, c).wash).toBe(0);
    expect(fn(0.5, c).wash).toBe(1);
    expect(washAt(0.5, 0.2)).toBe(1);
    expect(washAt(0.4, 0.2)).toBe(1);
    expect(washAt(0.25, 0)).toBeCloseTo(0.5, 6);
    for (let p = 0; p <= 1; p += 0.05) { const l = fn(p, c); expect(Math.min(l.outgoing.opacity, l.incoming.opacity)).toBe(0); }
  });
  it('cardFlip: edge-on at 0.5, rotates about y for left/right and x for up/down, no rotation once landed', () => {
    const fn = getTransition('cardFlip');
    const mid = fn(0.5, c);
    expect(Math.abs(mid.outgoing.rotateY ?? 0)).toBe(90);
    expect(mid.outgoing.opacity).toBe(0);
    expect(fn(0.25, c).outgoing.opacity).toBe(1);
    expect(fn(0.25, c).incoming.opacity).toBe(0);
    expect(fn(0.75, c).incoming.opacity).toBe(1);
    expect(fn(0.25, {...c, direction: 'up'}).outgoing.rotateX).not.toBeUndefined();
    expect(fn(0.25, {...c, direction: 'up'}).outgoing.rotateY).toBeUndefined();
    const end = fn(1, c);
    expect(end.incoming.rotateY).toBeUndefined();
    expect(end.incoming.opacity).toBe(1);
    expect(fn(0.25, c).incoming.perspective).toBeGreaterThan(1920);
  });
  it('numberMorph: odometer drift is small and calm halves it', () => {
    const fn = getTransition('numberMorph');
    const normal = Math.abs(fn(0.5, {...c, direction: 'up'}).outgoing.ty);
    const calm = Math.abs(fn(0.5, {...c, direction: 'up', tier: 'calm'}).outgoing.ty);
    expect(normal).toBeCloseTo(1080 * 0.04 * 0.5, 6);
    expect(calm).toBeCloseTo(normal / 2, 6);
    expect(fn(0.5, c).outgoing.blur).toBeLessThanOrEqual(4);
  });
  it('slideParallax: outgoing moves at half the speed of the incoming; calm travels 16%', () => {
    const fn = getTransition('slideParallax');
    const l = fn(0.5, c);
    // outgoing travels `parallax` (0.5) of the distance the incoming has left to cover: out = 0.5 * 1920 * p, incoming offset = 1920 * (1 - p)
    expect(Math.abs(l.outgoing.tx)).toBeCloseTo(0.5 * 1920 * 0.5, 6);
    expect(Math.abs(l.incoming.tx)).toBeCloseTo(1920 * 0.5, 6);
    expect(Math.abs(fn(0, {...c, tier: 'calm'}).incoming.tx)).toBeCloseTo(1920 * 0.16, 6);
    expect(fn(0, {...c, tier: 'calm'}).incoming.opacity).toBe(0);
  });
});

describe('calm tier and personality defaults', () => {
  it('calm swaps large-travel kinds, keeps the gentle ones, normal never changes anything', () => {
    for (const k of TRANSITION_KINDS) expect(effectiveTransition(k, 'normal')).toBe(k);
    expect(effectiveTransition('cardFlip', 'calm')).toBe('fadeThroughColor');
    expect(effectiveTransition('push', 'calm')).toBe('slideParallax');
    expect(effectiveTransition('numberMorph', 'calm')).toBe('numberMorph');
    for (const k of TRANSITION_KINDS) expect(TRANSITION_KINDS).toContain(CALM_SUBSTITUTE[k]);
    for (const k of TRANSITION_KINDS) expect(CALM_SUBSTITUTE[CALM_SUBSTITUTE[k]]).toBe(CALM_SUBSTITUTE[k]);
  });
  it('each personality has a default transition; normal and undefined stay blurDissolve', () => {
    expect(defaultTransitionFor('calm')).toBe('fadeThroughColor');
    expect(defaultTransitionFor('punchy')).toBe('slideParallax');
    expect(defaultTransitionFor('normal')).toBe('blurDissolve');
    expect(defaultTransitionFor(undefined)).toBe('blurDissolve');
    expect(defaultTierFor('calm')).toBe('calm');
    expect(defaultTierFor('punchy')).toBe('normal');
  });
  it('old themes keep the old defaults; the money pack is calm', () => {
    const old = createTheme({canvas: CANVAS.landscape30});
    expect(sceneTierOf(old, {})).toBe('normal');
    const money = themeFromPack(STYLE_PACKS.money, 'dark', {}, CANVAS.landscape30);
    expect(sceneTierOf(money, {})).toBe('calm');
    expect(sceneTierOf(money, {motionTier: 'normal'})).toBe('normal');
    expect(sceneTierOf(money, {}, 'normal')).toBe('normal');
  });
  it('defaultDirection covers every kind', () => {
    for (const k of TRANSITION_KINDS) expect(['left', 'right', 'up', 'down']).toContain(defaultDirection[k]);
  });
});

describe('sequence layout with the new options', () => {
  it('a scene can name its transition as a string; the window carries the kind and tier', () => {
    const {placements} = layoutSceneSequence(scenes([{transition: 'cardFlip', motionTier: 'calm'}, {}]), {transitionDuration: 0.6});
    expect(placements[0].transition?.kind).toBe('cardFlip');
    expect(placements[0].transition?.tier).toBe('calm');
    expect(placements[0].transition?.duration).toBe(0.6);
  });
  it('the sequence default kind and tier apply when the scene says nothing; the object form still works', () => {
    const a = layoutSceneSequence(scenes([{}, {}]), {transitionKind: 'numberMorph', motionTier: 'calm'}).placements[0].transition;
    expect(a?.kind).toBe('numberMorph');
    expect(a?.tier).toBe('calm');
    const b = layoutSceneSequence(scenes([{transition: {kind: 'slideParallax', duration: 0.9}}, {}])).placements[0].transition;
    expect(b?.kind).toBe('slideParallax');
    expect(b?.duration).toBe(0.9);
    expect(layoutSceneSequence(scenes([{transition: false}, {}])).placements[0].transition).toBeUndefined();
  });
  it('an old sequence keeps blurDissolve at 0.5 s with no tier', () => {
    const w = layoutSceneSequence(scenes([{}, {}])).placements[0].transition;
    expect(w?.kind).toBe('blurDissolve');
    expect(w?.duration).toBe(0.5);
    expect(w?.tier).toBeUndefined();
  });
  it('an unknown transition name throws a RangeError', () => {
    expect(() => layoutSceneSequence(scenes([{transition: 'spin' as never}, {}]))).toThrow(RangeError);
  });
});

describe('camera moves', () => {
  it('has three named moves with plans in absolute seconds', () => {
    expect([...CAMERA_MOVES]).toEqual(['slowPush', 'parallaxDrift', 'rackFocus']);
    const push = cameraMovePlan('slowPush', 4, 8, 1920);
    expect(push.keyframes).toEqual([{t: 4}, {t: 8, scale: 1.06, ease: 'ios'}]);
    expect(push.maxBlur).toBe(0);
  });
  it('parallaxDrift stays inside the zoom so the edges never show', () => {
    for (const tier of ['normal', 'calm'] as const) for (const w of [1080, 1920]) {
      const p = cameraMovePlan('parallaxDrift', 0, 5, w, tier);
      expect(p.parallax).toBe(true);
      for (const k of p.keyframes) expect(Math.abs(k.x ?? 0)).toBeLessThanOrEqual(((k.scale ?? 1) - 1) / 2 * w + 1e-9);
    }
  });
  it('calm halves every amplitude', () => {
    expect(cameraMovePlan('slowPush', 0, 4, 1920, 'calm').keyframes[1].scale).toBeCloseTo(1.03, 9);
    expect(cameraMovePlan('rackFocus', 0, 4, 1920, 'calm').maxBlur).toBe(3);
    expect(cameraMovePlan('rackFocus', 0, 4, 1920).maxBlur).toBe(6);
  });
  it('rack focus starts soft on the content, ends sharp, and never exceeds the cap', () => {
    expect(rackFocusBlur(0, 6)).toEqual({near: 6, far: 0});
    expect(rackFocusBlur(-1, 6).near).toBe(6);
    const end = rackFocusBlur(5, 6);
    expect(end.near).toBeLessThan(0.05);
    expect(end.far).toBeCloseTo(3.6, 1);
    let last = 7;
    for (let t = 0; t < 3; t += 0.1) { const n = rackFocusBlur(t, 6).near; expect(n).toBeLessThanOrEqual(last + 1e-9); expect(n).toBeLessThanOrEqual(6); last = n; }
    expect(rackFocusBlur(1, 0)).toEqual({near: 0, far: 0});
  });
  it('is deterministic', () => {
    expect(cameraMovePlan('rackFocus', 1, 3, 1080)).toEqual(cameraMovePlan('rackFocus', 1, 3, 1080));
  });
});

describe('project check and compile', () => {
  it('accepts valid names and shapes', () => {
    expect(checkEpisode(project([hook({transition: 'cardFlip', camera: 'slowPush', motionTier: 'calm'}), hook({id: 'h2'})]), ctx)).toEqual([]);
  });
  it('rejects an unknown transition and camera, listing the valid values', () => {
    const issues = checkEpisode(project([hook({transition: 'spin', camera: 'zoomy'})]), ctx);
    expect(issues.some((i) => i.path === 'scenes[0].transition' && i.message.includes('valid: push, blurDissolve') && i.message.includes('cardFlip'))).toBe(true);
    expect(issues.some((i) => i.path === 'scenes[0].camera' && i.message.includes('valid: slowPush, parallaxDrift, rackFocus'))).toBe(true);
  });
  it('rejects a bad motion tier and a bad transition kind in an object', () => {
    const issues = checkEpisode(project([hook({motionTier: 'loud', transition: {kind: 'spin'}})]), ctx);
    expect(issues.some((i) => i.path === 'scenes[0].motionTier' && i.message.includes('valid: normal, calm'))).toBe(true);
    expect(issues.some((i) => i.path === 'scenes[0].transition.kind' && i.message.includes('valid:'))).toBe(true);
  });
  it('validateMotionOptions is pure and reports shapes', () => {
    expect(validateMotionOptions({transition: 3 as never}, 's')[0].message).toContain('must be a name');
    expect(validateMotionOptions({cameraMove: 3 as never}, 's')[0].path).toBe('s.cameraMove');
    expect(validateMotionOptions({transition: false, motionTier: 'calm'}, 's')).toEqual([]);
  });
  it('compile copies transition, camera and motionTier into the scene', () => {
    const out = compileEpisode(project([hook({transition: 'numberMorph', camera: 'rackFocus', motionTier: 'calm'}), hook({id: 'h2', transition: false})]), {...ctx, datasets: {}});
    const a = out.scenes[0] as {transition?: unknown; cameraMove?: unknown; motionTier?: unknown};
    expect([a.transition, a.cameraMove, a.motionTier]).toEqual(['numberMorph', 'rackFocus', 'calm']);
    expect((out.scenes[1] as {transition?: unknown}).transition).toBe(false);
  });
});
