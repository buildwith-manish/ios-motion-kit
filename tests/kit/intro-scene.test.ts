import {describe, expect, it} from 'vitest';
import {INTRO_VARIANTS, SAMPLE_PACK} from '../../src/kit';
import {EPISODE_SCENE_TYPES, checkEpisode, compileEpisode, validNames} from '../../src/kit/project';
import project from '../../src/kit/project/sample/video.project.json';
import manifest from '../../src/kit/project/sample/data.manifest.json';

const ctx = {file: 'video.project.json', manifest: manifest as never, datasets: {}, scriptLineIds: ['s01', 's02', 's03', 's04', 's05']};
const intro = (props: Record<string, unknown>, duration: number = 2.4) => ({id: 'open', type: 'intro', duration, props});
const make = (scene: unknown, extra: Record<string, unknown> = {channelPack: SAMPLE_PACK}) => ({...project, scenes: [scene], datasets: [], ...extra});
const check = (scene: unknown, extra?: Record<string, unknown>) => checkEpisode(make(scene, extra), ctx);

describe('intro scene type', () => {
  it('is a registered scene type with no required fields', () => {
    expect(EPISODE_SCENE_TYPES).toContain('intro');
  });

  it('accepts every variant with the project channelPack', () => {
    for (const variant of INTRO_VARIANTS) expect(check(intro({variant, hitAt: 1.05}))).toEqual([]);
    expect(check(intro({}))).toEqual([]);
  });

  it('copies the project channelPack into the compiled scene', () => {
    const out = compileEpisode(make(intro({variant: 'bars', hitAt: 1})), ctx);
    expect(out.scenes[0]).toMatchObject({type: 'intro', variant: 'bars', hitAt: 1, duration: 2.4, channelPack: {id: SAMPLE_PACK.id}});
  });

  it('lists the valid variants for an unknown one, with file and path', () => {
    const issues = check(intro({variant: 'spin'}));
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({file: 'video.project.json', path: 'scenes[0].props.variant', level: 'error'});
    expect(issues[0].message).toContain('unknown intro variant "spin"');
    for (const v of INTRO_VARIANTS) expect(issues[0].message).toContain(v);
    expect(validNames('introVariant')).toEqual([...INTRO_VARIANTS]);
  });

  it('rejects a duration outside 1.2-3.0 s', () => {
    for (const d of [0.5, 3.5]) {
      const issues = check(intro({}, d));
      expect(issues.map((i) => i.path)).toEqual(['scenes[0].duration']);
      expect(issues[0].message).toContain('between 1.2 and 3');
    }
  });

  it('rejects hitAt that is not positive or not before the end', () => {
    expect(check(intro({hitAt: 0})).map((i) => i.path)).toEqual(['scenes[0].props.hitAt']);
    expect(check(intro({hitAt: -1})).map((i) => i.path)).toEqual(['scenes[0].props.hitAt']);
    const late = check(intro({hitAt: 2.4}));
    expect(late.map((i) => i.path)).toEqual(['scenes[0].props.hitAt']);
    expect(late[0].message).toContain('earlier than duration');
  });

  it('needs a channelPack in the project and validates it', () => {
    const none = check(intro({}), {});
    expect(none.map((i) => i.path)).toEqual(['scenes[0]']);
    expect(none[0].message).toContain('channelPack');
    const bad = check(intro({}), {channelPack: {...SAMPLE_PACK, monogram: 'TOOLONG'}});
    expect(bad.map((i) => i.path)).toEqual(['channelPack']);
  });
});
