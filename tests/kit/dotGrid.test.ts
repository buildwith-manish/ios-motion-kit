import {describe, expect, it} from 'vitest';
import {checkEpisode} from '../../src/kit/project';
import manifest from '../../src/kit/project/sample/data.manifest.json';
import project from '../../src/kit/project/sample/video.project.json';
import {dotGridLayout, dotGridModel} from '../../src/kit/charts/dotGrid';
import {layoutSceneSequence} from '../../src/kit/scenes/sequence';
import type {SceneDefinition} from '../../src/kit/scenes/types';

const projectContext = {file: 'video.project.json', manifest: manifest as never, datasets: {}};

describe('dotGridModel', () => {
  it('orders a full 3x3 ripple by distance from the centre, breaking ties by index', () => {
    expect(dotGridModel({rows: 3, cols: 3, lit: 9, reveal: 'ripple'}).order).toEqual([4, 1, 3, 5, 7, 0, 2, 6, 8]);
  });

  it('uses the same seeded shuffle for the same integer seed', () => {
    const options = {rows: 4, cols: 5, lit: 12, reveal: 'seeded' as const, seed: 713};
    expect(dotGridModel(options).order).toEqual(dotGridModel(options).order);
  });

  it('keeps hollow and question dots outside the lit set', () => {
    const model = dotGridModel({rows: 3, cols: 3, litIndices: [0, 1, 2], hollow: [3, 5], questionIndices: [4, 8]});
    expect([...model.hollowSet]).toEqual([3, 5]);
    expect([...model.questionSet]).toEqual([4, 8]);
    expect(() => dotGridModel({rows: 3, cols: 3, litIndices: [0], hollow: [0]})).toThrow(/hollow dots must be unlit/);
    expect(() => dotGridModel({rows: 3, cols: 3, litIndices: [0], questionIndices: [0]})).toThrow(/question dots must be unlit/);
  });

  it('caps the lit reveal schedule so its last start is within revealSeconds', () => {
    const model = dotGridModel({rows: 10, cols: 10, lit: 100, start: 2, stagger: 0.02, revealSeconds: 1.6});
    expect(model.effectiveStagger).toBeLessThan(0.02);
    expect(model.endAt).toBeLessThanOrEqual(3.6 + 1e-9);
    expect(model.endAt).toBeCloseTo(3.6, 8);
  });
});

describe('dotGridLayout', () => {
  it('fits square cells inside both landscape and portrait boxes', () => {
    for (const box of [
      {x: 80, y: 120, width: 1120, height: 560},
      {x: 70, y: 180, width: 500, height: 1040},
    ]) {
      const layout = dotGridLayout(10, 10, box, 8);
      expect(layout.cells).toHaveLength(100);
      for (const cell of layout.cells) {
        expect(cell.size).toBeCloseTo(layout.cellSize, 8);
        expect(cell.x).toBeGreaterThanOrEqual(box.x - 1e-8);
        expect(cell.y).toBeGreaterThanOrEqual(box.y - 1e-8);
        expect(cell.x + cell.size).toBeLessThanOrEqual(box.x + box.width + 1e-8);
        expect(cell.y + cell.size).toBeLessThanOrEqual(box.y + box.height + 1e-8);
      }
    }
  });
});

describe('dotGrid scene validation', () => {
  const scene: SceneDefinition = {
    id: 'grid',
    type: 'dotGrid',
    duration: 6,
    title: 'Progress across the grid',
    rows: 10,
    cols: 10,
    lit: 64,
    reveal: 'ripple',
    hollow: [70],
    questionIndices: [75],
  };

  it('validates scenes before layout and reports project file paths', () => {
    expect(() => layoutSceneSequence([scene])).not.toThrow();
    expect(() => layoutSceneSequence([{...scene, hollow: [12]}])).toThrow(/Scene "grid": hollow\[0\].*must be unlit/);

    const episode = {
      ...project,
      datasets: [],
      scenes: [{id: 'grid', type: 'dotGrid', duration: 6, props: {title: 'Progress', rows: 10, cols: 10, lit: 64, hollow: [70]}}],
    };
    expect(checkEpisode(episode, projectContext)).toEqual([]);
    const invalid = {
      ...episode,
      scenes: [{id: 'grid', type: 'dotGrid', duration: 6, props: {title: 'Progress', rows: 10, cols: 10, lit: 64, hollow: [12]}}],
    };
    const issue = checkEpisode(invalid, projectContext).find((item) => item.path === 'scenes[0].props.hollow[0]');
    expect(issue).toMatchObject({file: 'video.project.json', path: 'scenes[0].props.hollow[0]'});
    expect(issue?.message).toContain('must be unlit');
  });
});
