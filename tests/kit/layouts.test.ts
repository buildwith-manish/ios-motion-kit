import {describe, expect, it} from 'vitest';
import {CANVAS, LAYOUT_FORMATS, LAYOUT_NAMES, LAYOUT_SUPPORT, checkEpisode, checkLayouts, compileEpisode, createTheme, formatOfCanvas, layoutGeometry, rectInside, rectsOverlap, resolveLayout, sceneLayoutOf, unknownNameMessage, validNames} from '../../src/kit';
import type {LayoutFormat, SceneDefinition} from '../../src/kit';
import manifest from '../../src/kit/project/sample/data.manifest.json';

const SIZES: Record<LayoutFormat, [number, number]> = {long: [1600, 800], shorts: [900, 1500], square: [900, 900]};
const CONCRETE = LAYOUT_NAMES.filter((n) => n !== 'default');
const ctx = {file: 'video.project.json', manifest: manifest as never};
const project = (format: string, scenes: unknown[]) => ({version: 1, name: 'x', format, look: 'ocean', scenes});
const stat = (extra: Record<string, unknown>) => ({id: 's1', type: 'stat', duration: 3, props: {label: 'Rent', value: 12}, ...extra});

describe('layout geometry', () => {
  it('formats come from the aspect ratio', () => {
    expect(formatOfCanvas(CANVAS.landscape30)).toBe('long');
    expect(formatOfCanvas(CANVAS.vertical30)).toBe('shorts');
    expect(formatOfCanvas({width: 1080, height: 1080})).toBe('square');
  });

  it('every supported layout x format keeps its slots inside the safe rect and apart', () => {
    for (const [type, table] of Object.entries(LAYOUT_SUPPORT)) {
      for (const [layout, formats] of Object.entries(table)) {
        for (const format of formats ?? []) {
          const [w, h] = SIZES[format];
          const g = layoutGeometry(layout as never, format, w, h, 24);
          const slots = [g.title, g.hero, g.support, g.footer].filter((s): s is NonNullable<typeof s> => Boolean(s));
          for (const s of slots) expect(rectInside(s, w, h), `${type}/${layout}/${format} inside`).toBe(true);
          for (let a = 0; a < slots.length; a++) for (let b = a + 1; b < slots.length; b++) expect(rectsOverlap(slots[a], slots[b]), `${type}/${layout}/${format} overlap`).toBe(false);
        }
      }
    }
  });

  it('split is a row on long and a column elsewhere; sidebar needs long', () => {
    const long = layoutGeometry('split', 'long', 1600, 800, 24);
    expect(long.support && long.support.x > long.hero.x + long.hero.width).toBe(true);
    const tall = layoutGeometry('split', 'shorts', 900, 1500, 24);
    expect(tall.support && tall.support.y > tall.hero.y + tall.hero.height).toBe(true);
    expect(() => layoutGeometry('sidebar', 'shorts', 900, 1500, 24)).toThrow(RangeError);
    expect(layoutGeometry('fullBleed', 'square', 900, 900, 24).bleed).toBe(true);
  });

  it('is deterministic and rejects bad sizes', () => {
    expect(layoutGeometry('stack', 'long', 1600, 800, 24)).toEqual(layoutGeometry('stack', 'long', 1600, 800, 24));
    expect(() => layoutGeometry('hero', 'long', 0, 800, 24)).toThrow(RangeError);
    expect(() => layoutGeometry('hero', 'long', 1600, 800, -1)).toThrow(RangeError);
  });
});

describe('layout resolution', () => {
  it('default and undefined resolve silently', () => {
    expect(resolveLayout('stat', undefined, 'long')).toEqual({layout: 'default'});
    expect(resolveLayout('chartHeadline', 'default', 'long')).toEqual({layout: 'default'});
  });

  it('unsupported combinations fall back to default with a warning, never throw', () => {
    const noFormat = resolveLayout('ranking', 'sidebar', 'shorts');
    expect(noFormat.layout).toBe('default');
    expect(noFormat.issue?.message).toContain('needs format long');
    const noType = resolveLayout('chartHeadline', 'split', 'long');
    expect(noType.layout).toBe('default');
    expect(noType.issue?.message).toContain('no layout variants yet');
    expect(resolveLayout('hook', 'sidebar', 'long').issue?.message).toContain('not available');
    expect(resolveLayout('stat', 'nope', 'long').layout).toBe('default');
    expect(resolveLayout('stat', 'split', 'shorts').layout).toBe('split');
  });

  it('sceneLayoutOf uses the theme canvas', () => {
    const scene = {id: 'a', type: 'ranking', duration: 3, layout: 'sidebar', title: 't', data: []} as unknown as SceneDefinition;
    expect(sceneLayoutOf(scene, createTheme({canvas: CANVAS.landscape30}))).toBe('sidebar');
    expect(sceneLayoutOf(scene, createTheme({canvas: CANVAS.vertical30}))).toBe('default');
  });

  it('registry names are the layout names; unknown names list the valid ones', () => {
    expect(validNames('layout')).toEqual([...LAYOUT_NAMES]);
    expect(unknownNameMessage('layout', 'grid')).toContain('valid: default, hero, split, fullBleed, sidebar, stack');
    expect(LAYOUT_FORMATS).toEqual(['shorts', 'long', 'square']);
    expect(CONCRETE.length).toBe(5);
  });
});

describe('project check and compile', () => {
  it('warns (not errors) for an unsupported format, with file: path: message', () => {
    const issues = checkLayouts(project('shorts', [stat({layout: 'sidebar'})]), 'video.project.json');
    expect(issues).toEqual([{file: 'video.project.json', path: 'scenes[0].layout', level: 'warn', message: expect.stringContaining('needs format long')}]);
    expect(checkLayouts(project('long', [stat({layout: 'sidebar'})]), 'f')).toEqual([]);
  });

  it('errors for a layout that is not a string and warns for props.layout too', () => {
    const issues = checkLayouts(project('long', [stat({layout: 3}), stat({id: 's2', props: {label: 'a', value: 1, layout: 'stack'}}), {id: 's3', type: 'chartHeadline', duration: 3, layout: 'split'}]), 'f');
    expect(issues.map((i) => [i.path, i.level])).toEqual([['scenes[0].layout', 'error'], ['scenes[2].layout', 'warn']]);
  });

  it('checkEpisode rejects an unknown layout listing the valid values', () => {
    const issues = checkEpisode(project('long', [stat({layout: 'grid'})]), ctx);
    expect(issues.some((i) => i.path === 'scenes[0].layout' && i.message.includes('valid: default, hero, split'))).toBe(true);
  });

  it('compile copies a scene-level layout into the scene', () => {
    const out = compileEpisode(project('long', [stat({layout: 'split'})]), {...ctx, datasets: {}});
    expect((out.scenes[0] as {layout?: string}).layout).toBe('split');
  });
});
