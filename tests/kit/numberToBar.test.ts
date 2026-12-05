import {describe, expect, it} from 'vitest';
import {numberToBarDuration, numberToBarState} from '../../src/kit/morph/numberToBarMath';
import {morphAt} from '../../src/kit/morph/link';
import {checkEpisode} from '../../src/kit/project';
import manifest from '../../src/kit/project/sample/data.manifest.json';
import sampleProject from '../../src/kit/project/sample/video.project.json';
import {layoutSceneSequence} from '../../src/kit/scenes/sequence';
import type {SceneDefinition} from '../../src/kit/scenes/types';

const fromRect = {x: 120, y: 180, width: 420, height: 260, radius: 40};
const toRect = {x: 160, y: 620, width: 980, height: 120, radius: 18};
const options = {fromRect, toRect};
const projectContext = {file: 'video.project.json', manifest: manifest as never, datasets: {}};

const morphProject = (kind: unknown) => ({
  ...sampleProject,
  datasets: [],
  scenes: [{
    id: 'morph',
    type: 'hook',
    duration: 2,
    props: {title: 'A measure', morph: {id: 'figure', fromRect, toRect, kind}},
  }],
});

describe('numberToBarState', () => {
  it('starts at the number box and lands exactly on the target rect', () => {
    expect(numberToBarState(0.5, 0.5, options).rect).toEqual(fromRect);
    const end = numberToBarState(numberToBarDuration(), 0, options);
    expect(end.rect).toEqual(toRect);
    expect(end.barOpacity).toBe(1);
    expect(end.numberOpacity).toBe(0);
  });

  it('fades the number monotonically over the first 40 percent of the move', () => {
    const endTime = numberToBarDuration();
    let previous = 1;
    for (let i = 0; i <= 40; i++) {
      const time = endTime * 0.4 * (i / 40);
      const state = numberToBarState(time, 0, options);
      expect(state.numberOpacity).toBeLessThanOrEqual(previous + 1e-9);
      previous = state.numberOpacity;
    }
    expect(previous).toBe(0);
  });

  it('retargets from the sampled position without a jump', () => {
    const time = 0.28;
    const current = numberToBarState(time, 0, options);
    const next = numberToBarState(time, time, {
      fromRect: current.rect,
      toRect: {x: 40, y: 40, width: 320, height: 90, radius: 12},
      initialVelocity: 0.6,
    });
    expect(next.rect).toEqual(current.rect);
  });

  it('returns the same output at 24, 30, and 60 fps for the same second', () => {
    const states = [24, 30, 60].map((fps) => numberToBarState((fps / 2) / fps, 0, options));
    expect(states[0]).toEqual(states[1]);
    expect(states[1]).toEqual(states[2]);
  });

  it('validates the optional morph kind with the project file and prop path', () => {
    const issue = checkEpisode(morphProject('ellipse'), projectContext)
      .find((item) => item.path === 'scenes[0].props.morph.kind');
    expect(issue).toMatchObject({file: 'video.project.json', path: 'scenes[0].props.morph.kind', level: 'error'});
    expect(issue?.message).toContain('rect, numberToBar');
    expect(checkEpisode(morphProject('numberToBar'), projectContext).some((item) => item.path === 'scenes[0].props.morph.kind')).toBe(false);
  });

  it('carries numberToBar link geometry and timing while leaving default rect links untagged', () => {
    const scenes: SceneDefinition[] = [
      {id: 'number', type: 'hook', duration: 3, title: 'A number', morph: {id: 'bar', fromRect, toRect: fromRect, kind: 'numberToBar'}},
      {id: 'bar', type: 'hook', duration: 3, title: 'A bar', morph: {id: 'bar', fromRect: toRect, toRect, kind: 'numberToBar'}},
    ];
    const placements = layoutSceneSequence(scenes, {transitionDuration: 0.8}).placements;
    const transition = placements[0].transition!;
    const moving = morphAt(placements, Math.round((transition.start + transition.duration / 2) * 60), 60);
    expect(moving).toMatchObject({id: 'bar', kind: 'numberToBar', fromRect, toRect, start: transition.start, duration: transition.duration});

    const rectScenes: SceneDefinition[] = scenes.map((scene) => ({...scene, morph: {...scene.morph!, kind: 'rect'}}));
    const rectPlacements = layoutSceneSequence(rectScenes, {transitionDuration: 0.8}).placements;
    const rectTransition = rectPlacements[0].transition!;
    const rectMorph = morphAt(rectPlacements, Math.round((rectTransition.start + rectTransition.duration / 2) * 60), 60);
    expect(rectMorph).not.toHaveProperty('kind');
  });
});
