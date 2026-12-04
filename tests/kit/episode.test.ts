import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {EPISODE_REQUIRED_FIELDS, EPISODE_REQUIRED_ONE_OF, EPISODE_SCENE_TYPES, EpisodeError, checkEpisode, compileEpisode, compileEpisodeOrDraft, resolveBind} from '../../src/kit/project';
import project from '../../src/kit/project/sample/video.project.json';
import manifest from '../../src/kit/project/sample/data.manifest.json';
import ranking from '../../src/kit/project/sample/data/sample-ranking.json';
import change from '../../src/kit/project/sample/data/sample-change.json';

const datasets = {'sample-ranking': ranking, 'sample-change': change};
const ctx = {file: 'video.project.json', manifest: manifest as never, datasets, scriptLineIds: ['s01', 's02', 's03', 's04', 's05']};
const withScenes = (scenes: unknown[]) => ({...project, scenes});

describe('episode project', () => {
  it('knows every kit scene type', () => {
    const src = readFileSync('src/kit/scenes/types.ts', 'utf8');
    const types = [...src.matchAll(/export interface \w+ extends SceneBase \{[^}]*?type: '(\w+)'/gs)].map((m) => m[1]);
    expect([...EPISODE_SCENE_TYPES].sort()).toEqual(types.sort());
  });

  it('knows every required scene field', () => {
    const src = readFileSync('src/kit/scenes/types.ts', 'utf8');
    for (const m of src.matchAll(/export interface \w+ extends SceneBase \{(.*?)\n\}/gs)) {
      const type = /type: '(\w+)'/.exec(m[1])?.[1] ?? '';
      const fields = [...m[1].matchAll(/^ {2}(\w+): /gm)].map((f) => f[1]).filter((f) => f !== 'type');
      expect([type, EPISODE_REQUIRED_FIELDS[type]]).toEqual([type, fields]);
    }
  });

  it('reports a missing required field with its path', () => {
    const issues = checkEpisode(withScenes([{id: 'a', type: 'valueChange', duration: 3, props: {label: 'x'}, bind: {from: 'sample-change.before', to: 'sample-change.after'}}]), ctx);
    expect(issues.map((i) => i.path)).toEqual(['scenes[0].props.title']);
  });

  it('accepts either ranking form and rejects a ranking with neither', () => {
    expect(EPISODE_REQUIRED_ONE_OF.ranking).toEqual(['data', 'items']);
    const items = [{id: 'a', name: 'Alpha', value: 1}, {id: 'b', name: 'Bravo', value: 2}, {id: 'c', name: 'Charlie', value: 3}];
    expect(checkEpisode(withScenes([{id: 'a', type: 'ranking', duration: 20, props: {title: 'Stack', items}}]), ctx)).toEqual([]);
    expect(checkEpisode(withScenes([{id: 'a', type: 'ranking', duration: 20, props: {title: 'Stack'}}]), ctx).map((i) => i.path)).toEqual(['scenes[0].props.data']);
  });

  it('resolves dotted paths, indexes and slices', () => {
    expect(resolveBind('sample-change.after', datasets)).toEqual({ok: true, value: 125});
    expect(resolveBind('sample-ranking.rows.0.label', datasets)).toEqual({ok: true, value: 'Item A'});
    const slice = resolveBind('sample-ranking.rows.5:10', datasets);
    expect(slice.ok && (slice.value as {id: string}[]).map((r) => r.id).join('')).toBe('fghij');
    expect(resolveBind('sample-ranking.rows.99', datasets)).toMatchObject({ok: false});
    expect(resolveBind('nope.x', datasets)).toMatchObject({ok: false});
  });

  it('accepts the sample project', () => {
    expect(checkEpisode(project, ctx)).toEqual([]);
  });

  it('reports file and path for unknown scene types, data ids and script lines', () => {
    const bad = withScenes([
      {id: 'a', type: 'nope', duration: 3},
      {id: 'b', type: 'stat', duration: 3, props: {label: 'x'}, bind: {value: 'missing-ds.rows.0.value'}},
      {id: 'c', type: 'hook', duration: 3, props: {title: 'x'}, lines: ['zz9']},
    ]);
    const issues = checkEpisode(bad, ctx);
    expect(issues.every((i) => i.file === 'video.project.json' && i.level === 'error')).toBe(true);
    expect(issues.map((i) => i.path)).toEqual(['scenes[0].type', 'scenes[1].bind.value', 'scenes[2].lines[0]']);
    expect(issues[1].message).toContain('missing-ds');
  });

  it('flags a bad format, a reused line and UNKNOWN placeholders', () => {
    const issues = checkEpisode({...project, format: 'tall', scenes: [{id: 'a', type: 'hook', duration: 3, props: {title: 'UNKNOWN'}, lines: ['s01']}, {id: 'b', type: 'hook', duration: 3, props: {title: 'x'}, lines: ['s01']}]}, ctx);
    expect(issues.map((i) => `${i.level}:${i.path}`)).toEqual(['error:format', 'todo:scenes[0].props.title', 'error:scenes[1].lines[0]']);
  });

  it('compiles deterministically and attaches sources', () => {
    const a = compileEpisode(project, ctx);
    const b = compileEpisode(JSON.parse(JSON.stringify(project)), ctx);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a.canvas).toEqual({fps: 30, width: 1080, height: 1920});
    expect(a.atmosphere).toBe('midnight-aurora');
    expect(a.scenes.map((s) => s.id)).toEqual(['open', 'count-hook', 'count-3', 'count-2', 'count-1', 'move-hook', 'move-change', 'recap-6-10', 'recap-top5', 'sources', 'end']);
    const sources = a.scenes.find((s) => s.id === 'sources') as unknown as {type: string; bullets: string[]};
    expect(sources.type).toBe('method');
    expect(sources.bullets).toEqual(['Synthetic sample data (not real), 2026, arbitrary score; Synthetic sample data (not real), 2026, arbitrary units'.split('; ')[0], 'Synthetic sample data (not real), 2026, arbitrary units']);
    expect(a.sourceLines['count-3']).toBe('Source: Synthetic sample data (not real), 2026, arbitrary score');
    expect(a.lineMap).toMatchObject({s01: 'open', s02: 'count-hook', s04: 'recap-6-10', s05: 'end'});
  });

  it('expands top-10-recap into two five-row recaps and countdown-short from rank N to 1', () => {
    const c = compileEpisode(project, ctx);
    const recaps = c.scenes.filter((s) => s.type === 'recap') as unknown as {rows: {id: string}[]; top: number; startRank?: number}[];
    expect(recaps.map((r) => r.startRank)).toEqual([6, undefined]);
    expect(recaps.map((r) => r.rows.map((x) => x.id).join(''))).toEqual(['fghij', 'abcde']);
    const stats = c.scenes.filter((s) => s.type === 'stat') as unknown as {title: string; label: string; value: number}[];
    expect(stats.map((s) => [s.title, s.label, s.value])).toEqual([['#3', 'Item C', 84], ['#2', 'Item B', 91], ['#1', 'Item A', 98]]);
  });

  it('fails on missing data with the file and the path', () => {
    const sparse = {'sample-change': change, 'sample-ranking': {rows: ranking.rows.slice(0, 4)}};
    try {
      compileEpisode(project, {...ctx, datasets: sparse});
      throw new Error('should have thrown');
    } catch (e) {
      expect(e).toBeInstanceOf(EpisodeError);
      const issue = (e as EpisodeError).issues[0];
      expect(issue.file).toBe('video.project.json');
      expect(issue.path).toBe('scenes[3].params.rows');
    }
  });

  it('turns an incomplete project into a one-scene draft', () => {
    const draft = compileEpisodeOrDraft({...project, scenes: [{id: 'a', type: 'hook', duration: 3, props: {title: 'UNKNOWN'}}]}, ctx);
    expect(draft.draft).toBe(true);
    expect(draft.scenes.map((s) => s.id)).toEqual(['incomplete']);
    expect(draft.issues[0].path).toBe('scenes[0].props.title');
  });
});
