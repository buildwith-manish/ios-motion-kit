import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {BLUR_MAX, CANVAS, MissingAssetError, OBJECT_NAMES, PLATE_NAMES, assetEntry, assetPath, checkEpisode, clampBlur, compileEpisode, contentTheme, createTheme, layoutSceneSequence, safeRect, missingAssetMessage, nameSeed, objectBox, objectPose, placeholderObject, placeholderPlate, platePush, plateRegions, resolvePlate, scrimColor, unknownNameMessage} from '../../src/kit';
import {styleCheck} from '../../src/kit/gallery/pure';
import manifest from '../../src/kit/project/sample/data.manifest.json';

const ctx = {file: 'p.json', manifest: manifest as never};

const theme = createTheme({canvas: CANVAS.landscape30});
const light = createTheme({canvas: CANVAS.landscape30}, 'light');

describe('photo registry', () => {
  it('lists the assets.index.json names', () => {
    expect(PLATE_NAMES).toContain('housing');
    expect(OBJECT_NAMES).toContain('house');
    expect(PLATE_NAMES).toHaveLength(10);
    expect(OBJECT_NAMES).toHaveLength(14);
  });
  it('maps names to staticFile paths', () => {
    expect(assetPath('plate', 'housing')).toBe('kit/assets/topics/housing.jpg');
    expect(assetPath('object', 'grocery-bag')).toBe('kit/assets/objects/grocery-bag.png');
  });
  it('gives a clear error for unknown and missing assets', () => {
    expect(() => assetEntry('plate', 'moon')).toThrow(/Unknown plate "moon" \(valid: housing,/);
    expect(missingAssetMessage('object', 'house')).toMatch(/kit:fetch-assets/);
    expect(new MissingAssetError('plate', 'housing').message).toMatch(/placeholder/);
  });
  it('is validated by the project registries', () => {
    expect(unknownNameMessage('plate', 'housing')).toBeUndefined();
    expect(unknownNameMessage('object', 'ufo')).toMatch(/unknown object "ufo"/);
  });
  it('matches the manifest file list', () => {
    const manifest = JSON.parse(readFileSync('assets-manifest.json', 'utf8'));
    const files = manifest.files.map((f: {path: string}) => f.path);
    for (const n of PLATE_NAMES) expect(files).toContain(`topics/${n}.jpg`);
    for (const n of OBJECT_NAMES) expect(files).toContain(`objects/${n}.png`);
  });
});

describe('plate geometry and motion', () => {
  it('puts the plate in the left third (landscape) or top third (portrait)', () => {
    const l = plateRegions(CANVAS.landscape30);
    expect(l.plate).toEqual({left: 0, top: 0, width: 640, height: 1080});
    expect(l.content.left + l.content.width).toBe(1920);
    expect(l.content.width).toBe(1280);
    const p = plateRegions(CANVAS.vertical30);
    expect(p.axis).toBe('y');
    expect(p.plate.height).toBe(640);
  });
  it('lays templates out in a content theme with the same tokens', () => {
    const inner = contentTheme(theme);
    expect(inner.canvas.width).toBe(1280);
    expect(inner.canvas.height).toBe(1080);
    expect(inner.colors).toBe(theme.colors);
  });
  it('clamps blur to 0-24 and resolves defaults', () => {
    expect(clampBlur(99)).toBe(BLUR_MAX);
    expect(clampBlur(-3)).toBe(0);
    expect(clampBlur(undefined)).toBe(6);
    expect(resolvePlate({name: 'housing', scrimStrength: 4, vignette: -1}).scrimStrength).toBe(1);
    expect(resolvePlate({name: 'housing', vignette: -1}).vignette).toBe(0);
  });
  it('pushes slowly, deterministically, and holds at the end', () => {
    expect(platePush(0).scale).toBe(1);
    const a = platePush(5).scale, b = platePush(10).scale;
    expect(a).toBeGreaterThan(1);
    expect(b).toBeGreaterThan(a);
    expect(platePush(1000).scale).toBeCloseTo(1.06, 6);
    expect(platePush(5)).toEqual(platePush(5));
    expect(platePush(7, {push: 0}).scale).toBe(1);
  });
  it('picks scrim colours from theme tokens only', () => {
    expect(scrimColor(theme)).toBe(theme.colors.background.deep);
    for (const t of [theme, light]) {
      const dark = scrimColor(t, 'dark'), lite = scrimColor(t, 'light');
      expect([t.colors.background.deep, t.colors.text.primary]).toContain(dark);
      expect([t.colors.background.deep, t.colors.text.primary]).toContain(lite);
      expect(dark).not.toBe(lite);
    }
  });
  it('keeps the object inside the plate column and the title safe area, in both formats', () => {
    for (const canvas of [CANVAS.landscape30, CANVAS.vertical30]) {
      const t = createTheme({canvas});
      const {plate} = plateRegions(canvas);
      const s = safeRect(t, 'title');
      for (const size of [0.3, 0.78, 1.2]) {
        const b = objectBox(t, size);
        expect(b.left).toBeGreaterThanOrEqual(Math.max(plate.left, s.left));
        expect(b.top).toBeGreaterThanOrEqual(Math.max(plate.top, s.top));
        expect(b.left + b.width).toBeLessThanOrEqual(Math.min(plate.left + plate.width, s.left + s.width));
        expect(b.top + b.height).toBeLessThanOrEqual(Math.min(plate.top + plate.height, s.top + s.height));
      }
    }
  });
  it('enters with a spring, then floats subtly', () => {
    expect(objectPose(0).opacity).toBe(0);
    const early = objectPose(0.5), late = objectPose(3);
    expect(early.scale).toBeLessThan(late.scale);
    expect(late.scale).toBeCloseTo(1, 1);
    expect(late.opacity).toBeCloseTo(1, 1);
    expect(Math.abs(objectPose(2.2).float)).toBeLessThan(0.02);
    expect(objectPose(2.2, {float: false}).float).toBe(0);
  });
});

describe('placeholders', () => {
  it('are deterministic, differ per name, and load nothing external', () => {
    const a = placeholderPlate('housing', theme);
    expect(a).toBe(placeholderPlate('housing', theme));
    expect(a).not.toBe(placeholderPlate('food', theme));
    expect(decodeURIComponent(a)).not.toMatch(/https?:\/\/(?!www\.w3\.org)/);
    expect(placeholderObject('house', theme).startsWith('data:image/svg+xml')).toBe(true);
    expect(nameSeed('x', 3)).toEqual(nameSeed('x', 3));
  });
});

describe('scene props and style check', () => {
  it('accepts plate and object in scenes and keeps timing untouched', () => {
    const base = [{id: 'a', type: 'hook' as const, duration: 3, title: 'T'}, {id: 'b', type: 'hook' as const, duration: 3, title: 'U'}];
    const withPhotos = base.map((s) => ({...s, plate: 'housing', object: 'house'}));
    expect(layoutSceneSequence(withPhotos).duration).toBe(layoutSceneSequence(base).duration);
  });
  it('validates and compiles plate / object from project JSON, in props or on the scene', () => {
    const project = {version: 1, name: 'x', format: 'shorts', look: 'systemDark', scenes: [
      {id: 'a', type: 'hook', duration: 3, props: {title: 'T', plate: 'housing', object: {name: 'house', float: false}}},
      {id: 'b', type: 'hook', duration: 3, plate: {name: 'food', blur: 10}, props: {title: 'U'}},
    ]};
    expect(checkEpisode(project as never, ctx).filter((i) => i.level !== 'todo')).toEqual([]);
    const bad = {...project, scenes: [{id: 'a', type: 'hook', duration: 3, props: {title: 'T', plate: 'moon', object: {name: 'ufo'}}}]};
    const msgs = checkEpisode(bad as never, ctx).map((i) => i.message).join('\n');
    expect(msgs).toMatch(/unknown plate "moon"/);
    expect(msgs).toMatch(/unknown object "ufo"/);
    const out = compileEpisode(project as never, {...ctx, datasets: {}}) as {scenes: {plate?: unknown}[]};
    expect(out.scenes[0].plate).toBe('housing');
    expect(out.scenes[1].plate).toEqual({name: 'food', blur: 10});
  });
  it('leaves the device scene object (lockScreen / walletCard) alone', () => {
    const device = {version: 1, name: 'x', format: 'shorts', look: 'systemDark', scenes: [{id: 'd', type: 'device', duration: 4, props: {object: 'walletCard', title: 'T'}}]};
    expect(checkEpisode(device as never, ctx).filter((i) => /object/.test(i.message))).toEqual([]);
    expect(styleCheck(device, 'p.json')).toEqual([]);
    const scenes = layoutSceneSequence([{id: 'd', type: 'device', duration: 4, object: 'walletCard', title: 'T'} as never]);
    expect(scenes.placements[0].scene).toMatchObject({object: 'walletCard'});
  });
  it('style-check lists valid names for unknown plate / object', () => {
    const ok = {version: 1, name: 'x', scenes: [{id: 'a', type: 'hook', props: {plate: 'housing', object: 'house'}}]};
    expect(styleCheck(ok, 'p.json')).toEqual([]);
    const r = styleCheck({...ok, scenes: [{id: 'a', type: 'hook', plate: 'moon', props: {object: {name: 'ufo'}}}]}, 'p.json');
    expect(r.map((i) => i.path)).toEqual(['scenes[0].plate', 'scenes[0].props.object.name']);
    expect(r[0].message).toMatch(/valid: housing/);
  });
});
