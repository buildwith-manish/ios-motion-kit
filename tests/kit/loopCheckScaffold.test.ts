import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {describe, expect, it} from 'vitest';

const REPO = path.resolve(__dirname, '../..');
const node = (script: string, ...args: string[]) => spawnSync('node', [path.join(REPO, 'scripts', script), ...args], {encoding: 'utf8'});
const tmp = () => mkdtempSync(path.join(tmpdir(), 'loop-scaffold-'));
const read = (dir: string, rel: string) => readFileSync(path.join(dir, rel), 'utf8');
const DEFAULTS = {enabled: true, threshold: 0.5, compositions: [], skip: [], frameTolerance: 0, pixelThreshold: 8};

describe('new-video.mjs scaffold has the loop check', () => {
  const dir = path.join(tmp(), 'rent-story');
  const r = node('new-video.mjs', dir, '--name', 'Rent Story');
  it('creates loop.config.json (every setting optional) and the loop-check workflow', () => {
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.stdout).toMatch(/created  loop\.config\.json/);
    expect(r.stdout).toMatch(/created  \.github[\\/]workflows[\\/]loop-check\.yml/);
    expect(JSON.parse(read(dir, 'loop.config.json'))).toEqual(DEFAULTS);
  });
  it('package.json has check:loop and the SRT scripts are unchanged', () => {
    const pkg = JSON.parse(read(dir, 'package.json'));
    expect(pkg.scripts['check:loop']).toBe('node kit/scripts/loop_check.mjs');
    expect(pkg.scripts['export:srt']).toBe('node kit/scripts/export_srt.mjs');
    expect(pkg.scripts.render).toBe('node kit/scripts/export_srt.mjs --if-present && remotion render src/index.ts Rent-Story out/video.mp4');
  });
  it('loop-check.yml: dispatch + call, submodule checkout, runs the kit script, uploads report and images; no placeholder is left', () => {
    const y = read(dir, '.github/workflows/loop-check.yml');
    expect(y).toMatch(/workflow_dispatch:/);
    expect(y).toMatch(/workflow_call:/);
    expect(y).toMatch(/submodules: recursive/);
    expect(y).toMatch(/KIT_TOKEN/);
    expect(y.indexOf('kit/scripts/loop_check.mjs --id')).toBeGreaterThan(y.indexOf('npm ci'));
    expect(y.indexOf('actions/upload-artifact@v4')).toBeGreaterThan(y.indexOf('loop_check.mjs --id'));
    expect(y).toMatch(/name: loop-check/);
    expect(y).toMatch(/loop_report\.json/);
    expect(y).toMatch(/_loop\.png/);
    expect(y).not.toMatch(/__[A-Z_]+__/);
  });
  it('shorts.yml keeps the shorts job and adds a loop job that needs it', () => {
    const s = read(dir, '.github/workflows/shorts.yml');
    expect(s).toContain('reusable-shorts.yml@reuse-v1');
    expect(s).toMatch(/\n {2}loop:\n {4}needs: shorts\n {4}permissions: \{ contents: read \}\n {4}uses: \.\/\.github\/workflows\/loop-check\.yml\n {4}secrets: inherit/);
  });
  it('a second run keeps every existing file, including an edited loop.config.json', () => {
    writeFileSync(path.join(dir, 'loop.config.json'), '{"threshold": 2}\n');
    const again = node('new-video.mjs', dir, '--name', 'Rent Story');
    expect(again.status, again.stdout + again.stderr).toBe(0);
    expect(again.stdout).toMatch(/kept     loop\.config\.json/);
    expect(again.stdout).toMatch(/kept     \.github[\\/]workflows[\\/]loop-check\.yml/);
    expect(read(dir, 'loop.config.json')).toBe('{"threshold": 2}\n');
  });
});

describe('kit_init.mjs adds the loop check to an existing video repo and keeps what is there', () => {
  it('creates loop-check.yml and loop.config.json; an old shorts.yml is kept and a hint says how to hook it up', () => {
    const dir = tmp();
    mkdirSync(path.join(dir, '.github/workflows'), {recursive: true});
    const old = 'name: Shorts\njobs:\n  shorts:\n    uses: buildwith-manish/ios-motion-kit/.github/workflows/reusable-shorts.yml@reuse-v1\n';
    writeFileSync(path.join(dir, '.github/workflows/shorts.yml'), old);
    writeFileSync(path.join(dir, 'loop.config.json'), '{"skip": ["A"]}\n');
    const r = node('kit_init.mjs', dir);
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.stdout).toMatch(/created  \.github[\\/]workflows[\\/]loop-check\.yml/);
    expect(r.stdout).toMatch(/kept     \.github[\\/]workflows[\\/]shorts\.yml/);
    expect(r.stdout).toMatch(/kept     loop\.config\.json/);
    expect(read(dir, '.github/workflows/shorts.yml')).toBe(old);
    expect(read(dir, 'loop.config.json')).toBe('{"skip": ["A"]}\n');
    expect(r.stdout).toMatch(/does not run the loop check after the shorts/);
    expect(r.stdout).toMatch(/uses: \.\/\.github\/workflows\/loop-check\.yml/);
    expect(existsSync(path.join(dir, 'package.json'))).toBe(false);
  });
  it('an empty target gets all of it and no hint; the tag is filled in; running again keeps everything', () => {
    const dir = path.join(tmp(), 'new');
    const r = node('kit_init.mjs', dir, '--tag', 'reuse-v2');
    expect(r.status, r.stdout + r.stderr).toBe(0);
    for (const f of ['.github/workflows/loop-check.yml', '.github/workflows/shorts.yml', 'loop.config.json']) expect(existsSync(path.join(dir, f))).toBe(true);
    expect(JSON.parse(read(dir, 'loop.config.json'))).toEqual(DEFAULTS);
    expect(read(dir, '.github/workflows/shorts.yml')).toContain('reusable-shorts.yml@reuse-v2');
    expect(read(dir, '.github/workflows/shorts.yml')).toContain('loop-check.yml');
    expect(r.stdout).not.toMatch(/does not run the loop check/);
    const again = node('kit_init.mjs', dir);
    expect(again.stdout).toMatch(/kept     loop\.config\.json/);
    expect(again.stdout).toMatch(/0 file\(s\) written/);
    expect(again.stdout).not.toMatch(/does not run the loop check/);
  });
});
