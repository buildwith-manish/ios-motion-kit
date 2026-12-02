import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
// @ts-expect-error pngjs ships no types; it is the reference decoder in these tests
import {PNG} from 'pngjs';
import {describe, expect, it} from 'vitest';
// @ts-expect-error plain ESM script without types
import {CONFIG_DEFAULTS, parseArgs, parseCompositions, remotionCommand, selectCompositions, validateConfig} from '../../scripts/loop_check.mjs';
// @ts-expect-error plain ESM script without types
import {composeRow, decodePng, diffPanel, downscale, encodePng, outlineRegions} from '../../scripts/loop_check_png.mjs';

const REPO = path.resolve(__dirname, '../..');
const FAKE = path.join(REPO, 'tests/fixtures/loop-fake-remotion.mjs');
type Comp = {id: string; width: number; height: number; fps: number; frames: number; scene?: string; failstill?: boolean};
const SHORT = (id: string, scene: string, extra: Partial<Comp> = {}): Comp => ({id, width: 1080, height: 1920, fps: 30, frames: 450, scene, ...extra});

const project = (config?: unknown) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'loopcheck-'));
  mkdirSync(path.join(dir, 'src'));
  writeFileSync(path.join(dir, 'src/index.ts'), '// entry\n');
  if (config !== undefined) writeFileSync(path.join(dir, 'loop.config.json'), typeof config === 'string' ? config : JSON.stringify(config));
  return dir;
};
const check = (dir: string, comps: Comp[], ...args: string[]) => spawnSync('node', [path.join(REPO, 'scripts/loop_check.mjs'), ...args], {cwd: dir, encoding: 'utf8', env: {...process.env, LOOP_CHECK_REMOTION: `node ${FAKE}`, FAKE_COMPS: JSON.stringify(comps)}});
const report = (dir: string, out = 'out/loop-check') => JSON.parse(readFileSync(path.join(dir, out, 'loop_report.json'), 'utf8'));

describe('parseArgs', () => {
  it('reads --config --id --out --entry (also --name=value) and rejects the rest', () => {
    expect(parseArgs(['--config', 'a.json', '--id=Short-1', '--out', 'o', '--entry', 'e.ts'])).toEqual({config: 'a.json', id: 'Short-1', out: 'o', entry: 'e.ts'});
    expect(parseArgs([])).toEqual({});
    expect(() => parseArgs(['--id'])).toThrow(/needs a value/);
    expect(() => parseArgs(['--id', '--out'])).toThrow(/needs a value/);
    expect(() => parseArgs(['--nope'])).toThrow(/unknown option --nope/);
    expect(() => parseArgs(['x'])).toThrow(/unexpected argument/);
  });
});

describe('validateConfig', () => {
  it('an empty object (or no file) is the defaults', () => {
    const {config, errors} = validateConfig({});
    expect(errors).toEqual([]);
    expect(config).toEqual({enabled: true, threshold: 0.5, compositions: [], skip: [], frameTolerance: 0, pixelThreshold: 8});
    expect(CONFIG_DEFAULTS.threshold).toBe(0.5);
  });
  it('accepts every setting', () => {
    const {config, errors} = validateConfig({enabled: false, threshold: 2, compositions: ['A', ' B '], skip: ['C'], frameTolerance: 1.5, pixelThreshold: 0});
    expect(errors).toEqual([]);
    expect(config).toEqual({enabled: false, threshold: 2, compositions: ['A', 'B'], skip: ['C'], frameTolerance: 1.5, pixelThreshold: 0});
  });
  it('reports every problem with the file name, the setting and what was found', () => {
    const {errors} = validateConfig({enabled: 'yes', threshold: '0,5', compositions: 'Short-1', skip: [1], frameTolerance: -1, pixelThreshold: 300, treshold: 1}, 'my.json');
    expect(errors).toHaveLength(7);
    expect(errors).toContain('my.json: "enabled" must be true or false, got "yes"');
    expect(errors).toContain('my.json: "threshold" must be a number from 0 to 100 (the percentage of pixels that may differ), got "0,5"');
    expect(errors).toContain('my.json: "compositions" must be a list of composition ids like ["Short-1"], got "Short-1"');
    expect(errors).toContain('my.json: "skip" must only hold non-empty composition id strings, got 1');
    expect(errors).toContain('my.json: "frameTolerance" must be a number of frames >= 0, got -1');
    expect(errors.find((e: string) => e.includes('"pixelThreshold"'))).toMatch(/whole number from 0 to 255.*got 300/);
    expect(errors.find((e: string) => e.includes('"treshold"'))).toMatch(/unknown setting "treshold" \(did you mean "threshold"\?\)/);
  });
  it('threshold range and non-objects', () => {
    expect(validateConfig({threshold: 100}).errors).toEqual([]);
    expect(validateConfig({threshold: 0}).errors).toEqual([]);
    expect(validateConfig({threshold: 100.1}).errors).toHaveLength(1);
    expect(validateConfig({threshold: NaN}).errors).toHaveLength(1);
    expect(validateConfig([]).errors[0]).toMatch(/must be a JSON object.*an array/);
    expect(validateConfig(null).errors[0]).toMatch(/null/);
    expect(validateConfig({foo: 1}).errors[0]).toMatch(/unknown setting "foo"; known settings: enabled, threshold, compositions, skip, frameTolerance, pixelThreshold/);
  });
});

describe('templates/video/loop.config.json', () => {
  it('is valid and holds exactly the CLI defaults (so editing it is the only thing that changes behaviour)', () => {
    const file = JSON.parse(readFileSync(path.join(REPO, 'templates/video/loop.config.json'), 'utf8'));
    const {config, errors} = validateConfig(file, 'templates/video/loop.config.json');
    expect(errors).toEqual([]);
    expect(file).toEqual({enabled: true, threshold: 0.5, compositions: [], skip: [], frameTolerance: 0, pixelThreshold: 8});
    expect(config).toEqual(CONFIG_DEFAULTS);
  });
  it('the template config as the file of a project behaves like no file at all', () => {
    const withFile = project(readFileSync(path.join(REPO, 'templates/video/loop.config.json'), 'utf8'));
    const without = project();
    const comps = [SHORT('A', 'loops'), SHORT('B', 'jump')];
    const a = check(withFile, comps), b = check(without, comps);
    expect([a.status, a.stdout, a.stderr]).toEqual([b.status, b.stdout, b.stderr]);
  });
});

describe('parseCompositions (the table of `remotion compositions`)', () => {
  const table = '\u001b[2mThe following compositions are available:\u001b[0m\n\n' + [
    'My-Video          30      1920x1080      900 (30.00 sec)',
    'Short-1           30      1080x1920      450 (15.00 sec)',
    'Cover                     1080x1080      Still',
    'Short-NTSC        29.97   1080x1920      449 (14.98 sec)',
  ].join('\n') + '\n';
  it('reads id, fps, size and frames; a still has 1 frame', () => {
    expect(parseCompositions(table)).toEqual([
      {id: 'My-Video', fps: 30, width: 1920, height: 1080, durationInFrames: 900},
      {id: 'Short-1', fps: 30, width: 1080, height: 1920, durationInFrames: 450},
      {id: 'Cover', fps: 0, width: 1080, height: 1080, durationInFrames: 1},
      {id: 'Short-NTSC', fps: 29.97, width: 1080, height: 1920, durationInFrames: 449},
    ]);
  });
  it('ignores everything that is not a table row, and returns [] for an empty answer', () => {
    expect(parseCompositions('Bundling 100%\nSome warning 1080x1920\n')).toEqual([]);
    expect(parseCompositions('')).toEqual([]);
  });
});

describe('selectCompositions', () => {
  const all = [
    {id: 'Main', fps: 30, width: 1920, height: 1080, durationInFrames: 900},
    {id: 'Short-1', fps: 30, width: 1080, height: 1920, durationInFrames: 450},
    {id: 'Short-2', fps: 30, width: 1080, height: 1920, durationInFrames: 300},
    {id: 'Square', fps: 30, width: 1080, height: 1080, durationInFrames: 300},
    {id: 'Poster', fps: 0, width: 1080, height: 1920, durationInFrames: 1},
  ];
  const cfg = (o = {}) => validateConfig(o).config;
  it('empty list: every composition taller than wide (a square is not), minus skip, minus stills', () => {
    const r = selectCompositions(all, {config: cfg({skip: ['Short-2']})});
    expect(r.selected.map((c: {id: string}) => c.id)).toEqual(['Short-1']);
    expect(r.skipped).toEqual([{id: 'Main', reason: 'not vertical (1920x1080)'}, {id: 'Square', reason: 'not vertical (1080x1080)'}, {id: 'Short-2', reason: 'in "skip" of the config'}, {id: 'Poster', reason: 'a still (1 frame) has no loop'}]);
    expect(r.errors).toEqual([]);
  });
  it('a list in the config picks exactly those (any size), skip still applies, a missing id is an error', () => {
    expect(selectCompositions(all, {config: cfg({compositions: ['Main', 'Square']})}).selected.map((c: {id: string}) => c.id)).toEqual(['Main', 'Square']);
    expect(selectCompositions(all, {config: cfg({compositions: ['Main', 'Square'], skip: ['Main']})}).selected.map((c: {id: string}) => c.id)).toEqual(['Square']);
    const bad = selectCompositions(all, {config: cfg({compositions: ['Nope']})});
    expect(bad.errors[0]).toMatch(/composition "Nope" in "compositions" does not exist; the entry file has: Main, Short-1/);
  });
  it('--id beats the lists and the vertical rule; unknown id is an error; a still cannot be checked', () => {
    expect(selectCompositions(all, {config: cfg({skip: ['Main']}), id: 'Main'}).selected.map((c: {id: string}) => c.id)).toEqual(['Main']);
    expect(selectCompositions(all, {config: cfg(), id: 'Nope'}).errors[0]).toMatch(/--id Nope: no such composition/);
    const still = selectCompositions(all, {config: cfg(), id: 'Poster'});
    expect(still.selected).toEqual([]);
    expect(still.skipped[0].reason).toMatch(/still/);
  });
});

describe('remotionCommand', () => {
  it('defaults to npx --no-install remotion; the override is words or a JSON array', () => {
    expect(remotionCommand({}).slice(1)).toEqual(['--no-install', 'remotion']);
    expect(remotionCommand({LOOP_CHECK_REMOTION: 'node /x/fake.mjs'})).toEqual(['node', '/x/fake.mjs']);
    expect(remotionCommand({LOOP_CHECK_REMOTION: '["node","/a b/fake.mjs"]'})).toEqual(['node', '/a b/fake.mjs']);
  });
});

describe('the CLI, with a fake remotion that renders nothing', () => {
  it('no config file at all works: vertical compositions are checked, the others skipped; one failing short gives exit 1, the report and the picture', () => {
    const dir = project();
    const comps = [{id: 'Main', width: 1920, height: 1080, fps: 30, frames: 900, scene: 'static'}, SHORT('Short-Good', 'loops'), SHORT('Short-Bad', 'jump')];
    const r = check(dir, comps);
    expect(r.status, r.stdout + r.stderr).toBe(1);
    expect(r.stdout).toMatch(/loop: PASS Short-Good \(1080x1920, 15 s, 450 frames at 30 fps\): the last frame differs from the first in [0-9.<]+% of the pixels \(limit 0\.50%\)/);
    expect(r.stderr).toMatch(/loop: FAIL Short-Bad \(1080x1920, 15 s, 450 frames at 30 fps\): the last frame \(449\) differs from the first frame \(0\) in 19\.8% of the pixels \(limit 0\.50%\)/);
    expect(r.stderr).toMatch(/region that does not match: bottom \(100% of the changed pixels\)\n/);
    expect(r.stderr).toMatch(/one ordinary step \(frame 448 to 449\) changes 0%/);
    expect(r.stderr).toMatch(/loop-safe periods for 15 s: 0\.5, 0\.6, 0\.833, 1, 1\.5, 1\.667, 2\.5, 3, 5, 7\.5, 15/);
    expect(r.stderr).toMatch(/image: out\/loop-check\/Short-Bad_loop\.png/);
    expect(r.stdout + r.stderr).toMatch(/2 checked, 1 passed, 1 failed, 1 skipped; report: out\/loop-check\/loop_report\.json/);
    expect(r.stdout + r.stderr).not.toMatch(/loops cleanly/i);

    const rep = report(dir);
    expect(rep.summary).toEqual({checked: 2, passed: 1, failed: 1, errors: 0, skipped: 1});
    expect(rep.skipped).toEqual([{id: 'Main', reason: 'not vertical (1920x1080)'}]);
    const bad = rep.results.find((x: {id: string}) => x.id === 'Short-Bad');
    expect(bad).toMatchObject({status: 'fail', width: 1080, height: 1920, fps: 30, durationInFrames: 450, durationSeconds: 15, thresholdPercent: 0.5, frames: {first: 0, prev: 448, last: 449}});
    expect(bad.loop.aboveThreshold).toBe(true);
    expect(bad.loop.percent).toBeGreaterThan(15);
    expect(bad.region[0]).toEqual({name: 'bottom', share: 1});
    expect(bad.loop.regions[0]).toMatchObject({row: expect.any(Number), diffPixels: expect.any(Number)});
    expect(bad.loopSafePeriods).toContain(2.5);
    expect(bad.step.percent).toBe(0); // quiet steps at the end, a cut at the join
    expect(bad.notes).toEqual([]);
    const good = rep.results.find((x: {id: string}) => x.id === 'Short-Good');
    expect(good.status).toBe('pass');
    expect(good.loop.percent).toBeLessThan(0.5);

    // the picture: first | last | diff with a label strip, valid PNG
    const png = PNG.sync.read(readFileSync(path.join(dir, 'out/loop-check/Short-Bad_loop.png')));
    expect(png.width).toBe(54 * 3 + 16);
    expect(png.height).toBe(96 + 33);
    expect(existsSync(path.join(dir, 'out/loop-check/frames/Short-Bad/first.png'))).toBe(true);
    expect(existsSync(path.join(dir, 'out/loop-check/frames/Short-Bad/prev.png'))).toBe(true);
    expect(existsSync(path.join(dir, 'out/loop-check/frames/Short-Bad/last.png'))).toBe(true);
    expect(existsSync(path.join(dir, 'out/loop-check/Main_loop.png'))).toBe(false);
  });

  it('all passing: exit 0', () => {
    const dir = project();
    const r = check(dir, [SHORT('A', 'loops'), SHORT('B', 'static')]);
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.stdout).toMatch(/2 checked, 2 passed, 0 failed/);
    expect(report(dir).summary).toMatchObject({passed: 2, failed: 0});
  });

  it('the threshold in the config decides: the same 20 % jump fails at 0.5 and passes at 25', () => {
    const strict = project({threshold: 0.5});
    expect(check(strict, [SHORT('J', 'jump')]).status).toBe(1);
    const loose = project({threshold: 25});
    const r = check(loose, [SHORT('J', 'jump')]);
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.stdout).toMatch(/PASS J .*limit 25\.0%/);
  });

  it('pixelThreshold: a colour change smaller than it is not a difference', () => {
    const dir = project({pixelThreshold: 255});
    expect(check(dir, [SHORT('J', 'jump')]).status).toBe(0);
  });

  it('--id checks one composition of any size; --out moves the report', () => {
    const dir = project();
    const r = check(dir, [{id: 'Main', width: 1920, height: 1080, fps: 30, frames: 900, scene: 'static'}, SHORT('Short-Bad', 'jump')], '--id', 'Main', '--out', 'build/lc');
    expect(r.status, r.stdout + r.stderr).toBe(0);
    const rep = report(dir, 'build/lc');
    expect(rep.results.map((x: {id: string}) => x.id)).toEqual(['Main']);
    expect(existsSync(path.join(dir, 'build/lc/Main_loop.png'))).toBe(true);
    expect(existsSync(path.join(dir, 'out'))).toBe(false);
  });

  it('config lists: compositions picks them, skip removes them; unknown ids are a config error (exit 2)', () => {
    const comps = [SHORT('A', 'jump'), SHORT('B', 'jump'), SHORT('C', 'jump')];
    const skipA = project({skip: ['A', 'B']});
    const r1 = check(skipA, comps);
    expect(r1.status).toBe(1);
    expect(report(skipA).results.map((x: {id: string}) => x.id)).toEqual(['C']);
    const listed = project({compositions: ['B']});
    check(listed, comps);
    expect(report(listed).results.map((x: {id: string}) => x.id)).toEqual(['B']);
    const bad = project({compositions: ['Nope']});
    const r2 = check(bad, comps);
    expect(r2.status).toBe(2);
    expect(r2.stderr).toMatch(/composition "Nope" in "compositions" does not exist; the entry file has: A, B, C/);
    expect(existsSync(path.join(bad, 'out'))).toBe(false);
  });

  it('an invalid config prints every problem and exits 2 without rendering anything', () => {
    const dir = project({threshold: 'high', skip: 'A', bogus: true});
    const r = check(dir, [SHORT('A', 'jump')]);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/loop\.config\.json: "threshold" must be a number from 0 to 100/);
    expect(r.stderr).toMatch(/"skip" must be a list of composition ids/);
    expect(r.stderr).toMatch(/unknown setting "bogus"/);
    expect(existsSync(path.join(dir, 'out'))).toBe(false);
    const broken = project('{"threshold": ');
    const r2 = check(broken, [SHORT('A', 'jump')]);
    expect(r2.status).toBe(2);
    expect(r2.stderr).toMatch(/loop\.config\.json is not valid JSON/);
  });

  it('--config: another file; a named file that does not exist is an error, the default one may be missing', () => {
    const dir = project();
    writeFileSync(path.join(dir, 'other.json'), '{"threshold": 50}');
    expect(check(dir, [SHORT('J', 'jump')], '--config', 'other.json').status).toBe(0);
    const r = check(dir, [SHORT('J', 'jump')], '--config', 'missing.json');
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/missing\.json does not exist/);
    expect(check(dir, [SHORT('J', 'static')]).status).toBe(0);
  });

  it('"enabled": false does nothing (exit 0, no render, no output folder)', () => {
    const dir = project({enabled: false});
    const r = check(dir, [SHORT('J', 'jump')]);
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/disabled/);
    expect(existsSync(path.join(dir, 'out'))).toBe(false);
  });

  it('a repo without vertical compositions: exit 0 with a notice and no output', () => {
    const dir = project();
    const r = check(dir, [{id: 'Main', width: 1920, height: 1080, fps: 30, frames: 900, scene: 'static'}]);
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.stdout).toMatch(/nothing to check: 1 composition\(s\), none is vertical and selected \(Main: not vertical \(1920x1080\)\)/);
    expect(existsSync(path.join(dir, 'out'))).toBe(false);
  });

  it('a still that cannot be rendered is reported as an error for that composition, the others are still checked, exit 1', () => {
    const dir = project();
    const r = check(dir, [SHORT('Broken', 'loops', {failstill: true}), SHORT('Fine', 'loops')]);
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/ERROR Broken: "remotion still" for frame 0 failed \(exit 1\)\nError: browser crashed/);
    expect(r.stdout).toMatch(/PASS Fine/);
    const rep = report(dir);
    expect(rep.summary).toMatchObject({checked: 2, passed: 1, failed: 0, errors: 1});
    expect(rep.results.find((x: {id: string}) => x.id === 'Broken')).toMatchObject({status: 'error'});
    expect(r.stderr).toMatch(/1 could not be checked/);
  });

  it('a missing entry file and an unknown --id are usage errors (exit 2); a still given as --id too', () => {
    const dir = project();
    const noEntry = check(dir, [SHORT('A', 'loops')], '--entry', 'nope.ts');
    expect(noEntry.status).toBe(2);
    expect(noEntry.stderr).toMatch(/entry file nope\.ts does not exist/);
    const unknown = check(dir, [SHORT('A', 'loops')], '--id', 'Z');
    expect(unknown.status).toBe(2);
    expect(unknown.stderr).toMatch(/--id Z: no such composition; the entry file has: A/);
    const still = check(dir, [{id: 'Poster', width: 1080, height: 1920, fps: 0, frames: 1, scene: 'static'}], '--id', 'Poster');
    expect(still.status).toBe(2);
    expect(still.stderr).toMatch(/a still \(1 frame\) has no loop/);
    expect(check(dir, [], '--bogus').status).toBe(2);
  });

  it('remotion itself failing (no compositions, bad exit) is exit 1 with its output', () => {
    const dir = project();
    const r = spawnSync('node', [path.join(REPO, 'scripts/loop_check.mjs')], {cwd: dir, encoding: 'utf8', env: {...process.env, LOOP_CHECK_REMOTION: 'node -e process.exit(3)'}});
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/"remotion compositions src\/index\.ts" failed \(exit 3\)/);
    const empty = check(dir, []);
    expect(empty.status).toBe(1);
    expect(empty.stderr).toMatch(/no compositions found/);
  });

  it('frameTolerance widens the suggested periods: 449 frames lists 5 s only with a tolerance of 1', () => {
    const exact = project();
    check(exact, [SHORT('N', 'jump', {frames: 449})]);
    expect(report(exact).results[0].loopSafePeriods).toEqual([14.966667]);
    const tol = project({frameTolerance: 1});
    const r = check(tol, [SHORT('N', 'jump', {frames: 449})]);
    expect(report(tol).results[0].loopSafePeriods).toContain(5);
    expect(r.stderr).toMatch(/loop-safe periods for 14\.967 s \(within 1 frame\(s\)\): .*\b5\b/);
    expect(exact && check(exact, [SHORT('N', 'jump', {frames: 449})]).stderr).toMatch(/only the whole clip/);
  });

  it('a duplicated first/last frame is called out (stutter), also on a pass', () => {
    const dir = project();
    const r = check(dir, [SHORT('Dup', 'dup')]);
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/note Dup: the last frame is identical to the first: the loop shows this picture for two frames in a row/);
    expect(report(dir).results[0].notes[0]).toMatch(/identical to the first/);
  });

  it('a jump as large as the step into the last frame is flagged (fast motion or a glitch in the last frame)', () => {
    const dir = project({threshold: 0.5});
    const r = check(dir, [SHORT('Fast', 'glitch')]);
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/note Fast: the step into the last frame \(.*\) is about as large as the jump back to the first frame \(.*\)/);
  });

  it('two-frame clips work (the frame before the last is the first)', () => {
    const dir = project();
    const r = check(dir, [SHORT('Two', 'static', {frames: 2})]);
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(report(dir).results[0].frames).toEqual({first: 0, prev: 0, last: 1});
  });
});

describe('PNG codec (checked against pngjs, the reference)', () => {
  const pattern = (w: number, h: number, ch: number) => {
    const d = new Uint8Array(w * h * ch);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < ch; c++) d[(y * w + x) * ch + c] = (x * 7 + y * 13 + c * 50 + ((x * y) % 11)) & 255;
    return d;
  };
  it('encodes RGBA that pngjs reads back exactly, and decodes its own output', () => {
    const img = {width: 37, height: 23, data: pattern(37, 23, 4)};
    const buf = encodePng(img);
    const ref = PNG.sync.read(buf);
    expect([ref.width, ref.height]).toEqual([37, 23]);
    expect(Array.from(ref.data)).toEqual(Array.from(img.data));
    const back = decodePng(buf);
    expect(back.width).toBe(37);
    expect(Array.from(back.data)).toEqual(Array.from(img.data));
  });
  it('decodes what pngjs writes: RGBA, RGB, grey and grey+alpha with the adaptive filters, 8 and 16 bit', () => {
    for (const [colorType, ch] of [[6, 4], [2, 3], [0, 1], [4, 2]] as const) {
      for (const bitDepth of [8, 16] as const) {
        const w = 31, h = 19;
        const rgba = new Uint8Array(w * h * 4);
        const p = pattern(w, h, 4);
        rgba.set(p);
        const png = new PNG({width: w, height: h, colorType, inputColorType: 6, inputHasAlpha: true, bitDepth, filterType: -1});
        png.data = Buffer.from(rgba);
        const buf = PNG.sync.write(png, {colorType, inputColorType: 6, inputHasAlpha: true, bitDepth, filterType: -1});
        const ours = decodePng(buf);
        const ref = PNG.sync.read(buf);
        expect(ours.width, `ct ${colorType} depth ${bitDepth}`).toBe(w);
        // pngjs scales 16 bit down with rounding of a different kind; compare allowing 1 level there
        let worst = 0;
        for (let i = 0; i < ours.data.length; i++) worst = Math.max(worst, Math.abs(ours.data[i] - ref.data[i]));
        expect(worst, `ct ${colorType} depth ${bitDepth} (${ch} samples)`).toBeLessThanOrEqual(bitDepth === 16 ? 1 : 0);
      }
    }
  });
  it('decodes palette images with transparency and 1/2/4 bit grey', async () => {
    const {deflateSync} = await import('node:zlib');
    const crcTable = Array.from({length: 256}, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
    const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (type: string, data: Buffer) => { const h = Buffer.alloc(8); h.writeUInt32BE(data.length); h.write(type, 4, 'latin1'); const c = Buffer.alloc(4); c.writeUInt32BE(crc(Buffer.concat([h.subarray(4), data]))); return Buffer.concat([h, data, c]); };
    const make = (w: number, h: number, depth: number, colorType: number, rows: number[][], extra: Buffer[] = []) => {
      const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = depth; ihdr[9] = colorType;
      const raw = Buffer.concat(rows.map((r) => Buffer.from([0, ...r])));
      return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), ...extra, chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
    };
    // 4 x 2 palette image, 2 bit indices: row 0 = 0 1 2 3, row 1 = 3 2 1 0; palette red, green, blue, white; index 1 half transparent
    const plte = chunk('PLTE', Buffer.from([255, 0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255]));
    const trns = chunk('tRNS', Buffer.from([255, 128]));
    const pal = decodePng(make(4, 2, 2, 3, [[0b00011011], [0b11100100]], [plte, trns]));
    expect(Array.from(pal.data.slice(0, 16))).toEqual([255, 0, 0, 255, 0, 255, 0, 128, 0, 0, 255, 255, 255, 255, 255, 255]);
    expect(Array.from(pal.data.slice(16, 20))).toEqual([255, 255, 255, 255]);
    // 8 x 1 1-bit grey: 10101010 -> white black white black ...
    const grey1 = decodePng(make(8, 1, 1, 0, [[0b10101010]]));
    expect(Array.from(grey1.data.slice(0, 8))).toEqual([255, 255, 255, 255, 0, 0, 0, 255]);
    // 2 x 1 4-bit grey: 0xF 0x5 -> 255, 85
    const grey4 = decodePng(make(2, 1, 4, 0, [[0xf5]]));
    expect([grey4.data[0], grey4.data[4]]).toEqual([255, 85]);
  });
  it('says what is wrong with a bad file', () => {
    const good = encodePng({width: 4, height: 4, data: new Uint8Array(64)});
    expect(() => decodePng(Buffer.from('hello world, not a png'))).toThrow(/bad signature/);
    const damaged = Buffer.from(good); damaged[40] ^= 0xff;
    expect(() => decodePng(damaged)).toThrow(/bad checksum/);
    expect(() => decodePng(good.subarray(0, 40))).toThrow(/truncated/);
    const interlaced = Buffer.from(good); interlaced[28] = 1;
    // fix the IHDR crc so only the interlace flag is the problem
    const ihdrCrc = (() => { const t = Array.from({length: 256}, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }); let c = 0xffffffff; for (const x of interlaced.subarray(12, 29)) c = t[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; })();
    interlaced.writeUInt32BE(ihdrCrc, 29);
    expect(() => decodePng(interlaced)).toThrow(/interlaced PNG files are not supported/);
    expect(() => encodePng({width: 2, height: 2, data: new Uint8Array(3)})).toThrow(RangeError);
  });
});

describe('report image helpers', () => {
  const solid = (w: number, h: number, rgba: number[]) => { const data = new Uint8Array(w * h * 4); for (let i = 0; i < w * h; i++) data.set(rgba, i * 4); return {width: w, height: h, data}; };
  it('downscale averages blocks and keeps odd sizes', () => {
    const img = solid(5, 3, [100, 100, 100, 255]);
    img.data.set([200, 200, 200, 255], 0); // pixel (0,0)
    const d = downscale(img, 2);
    expect([d.width, d.height]).toEqual([3, 2]);
    expect(d.data[0]).toBe(125); // (200 + 3 x 100) / 4
    expect(downscale(img, 1)).toBe(img);
    expect(() => downscale(img, 0)).toThrow(RangeError);
  });
  it('diffPanel paints a block red when any pixel in it differs; the rest is dimmed grey', () => {
    const a = solid(8, 8, [200, 200, 200, 255]);
    const b = solid(8, 8, [200, 200, 200, 255]);
    b.data.set([0, 0, 0, 255], (5 * 8 + 6) * 4);
    const p = diffPanel(a, b, {threshold: 8, factor: 4});
    expect([p.width, p.height]).toEqual([2, 2]);
    expect(Array.from(p.data.slice(12, 16))).toEqual([255, 45, 85, 255]); // block (1,1)
    expect(p.data[0]).toBe(Math.round(18 + 200 * 0.35)); // block (0,0): dimmed
    expect(p.data[0]).toBe(p.data[1]);
  });
  it('outlineRegions draws a rectangle (at 1/factor size) and leaves the input alone', () => {
    const img = solid(20, 20, [0, 0, 0, 255]);
    const out = outlineRegions(img, [{x: 4, y: 4, width: 8, height: 8}], {factor: 1, thickness: 1});
    const px = (x: number, y: number) => Array.from(out.data.slice((y * 20 + x) * 4, (y * 20 + x) * 4 + 3));
    expect(px(4, 4)).toEqual([255, 214, 0]);
    expect(px(11, 11)).toEqual([255, 214, 0]);
    expect(px(8, 8)).toEqual([0, 0, 0]);
    expect(px(3, 3)).toEqual([0, 0, 0]);
    expect(img.data[(4 * 20 + 4) * 4]).toBe(0);
    const half = outlineRegions(solid(10, 10, [0, 0, 0, 255]), [{x: 4, y: 4, width: 8, height: 8}], {factor: 2, thickness: 1});
    expect(Array.from(half.data.slice((2 * 10 + 2) * 4, (2 * 10 + 2) * 4 + 3))).toEqual([255, 214, 0]);
  });
  it('composeRow puts the panels side by side under a label strip', () => {
    const row = composeRow([{img: solid(10, 12, [255, 0, 0, 255]), label: 'FIRST'}, {img: solid(10, 12, [0, 255, 0, 255]), label: 'DIFF'}], {gap: 4, labelScale: 2});
    expect([row.width, row.height]).toEqual([24, 12 + 7 * 2 + 12]);
    const at = (x: number, y: number) => Array.from(row.data.slice((y * row.width + x) * 4, (y * row.width + x) * 4 + 3));
    expect(at(0, 26)).toEqual([255, 0, 0]);
    expect(at(14, 26)).toEqual([0, 255, 0]);
    expect(at(11, 26)).toEqual([18, 18, 22]); // the gap
    expect(() => composeRow([])).toThrow(RangeError);
  });
});
