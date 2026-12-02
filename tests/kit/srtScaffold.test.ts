import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {describe, expect, it} from 'vitest';

const REPO = path.resolve(__dirname, '../..');
const node = (script: string, ...args: string[]) => spawnSync('node', [path.join(REPO, 'scripts', script), ...args], {encoding: 'utf8'});
const tmp = () => mkdtempSync(path.join(tmpdir(), 'srt-scaffold-'));
const read = (dir: string, rel: string) => readFileSync(path.join(dir, rel), 'utf8');

describe('new-video.mjs scaffold has the SRT export', () => {
  const dir = path.join(tmp(), 'rent-story');
  const r = node('new-video.mjs', dir, '--name', 'Rent Story');
  it('creates srt.config.json and the srt workflow, with every setting and nothing else required', () => {
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.stdout).toMatch(/created  srt\.config\.json/);
    expect(r.stdout).toMatch(/created  \.github[\\/]workflows[\\/]srt\.yml/);
    expect(JSON.parse(read(dir, 'srt.config.json'))).toEqual({enabled: true, maxChars: 42, maxLines: 2, minCue: 1, maxCue: 6, offsetSeconds: 0, vtt: false});
  });
  it('package.json: export:srt, and render runs the export before remotion', () => {
    const pkg = JSON.parse(read(dir, 'package.json'));
    expect(pkg.scripts['export:srt']).toBe('node kit/scripts/export_srt.mjs');
    expect(pkg.scripts.render).toBe('node kit/scripts/export_srt.mjs --if-present && remotion render src/index.ts Rent-Story out/video.mp4');
  });
  it('render.yml runs the srt job first and the render job needs it; srt.yml validates, then uploads the SRT', () => {
    const render = read(dir, '.github/workflows/render.yml');
    expect(render).toMatch(/\n {2}srt:\n {4}permissions: \{ contents: read \}\n {4}uses: \.\/\.github\/workflows\/srt\.yml\n {4}secrets: inherit/);
    expect(render).toMatch(/\n {2}render:\n {4}needs: srt\n/);
    expect(render).toContain('reusable-render.yml@reuse-v1');
    const srt = read(dir, '.github/workflows/srt.yml');
    expect(srt.indexOf('export_srt.mjs --if-present')).toBeGreaterThan(0);
    expect(srt.indexOf('actions/upload-artifact@v4')).toBeGreaterThan(srt.indexOf('export_srt.mjs --if-present'));
    expect(srt).toMatch(/workflow_call:/);
    expect(srt).toMatch(/workflow_dispatch:/);
    expect(srt).toMatch(/name: subtitles/);
    expect(srt).toMatch(/KIT_TOKEN/);
  });
  it('a second run keeps every existing file, including an edited srt.config.json', () => {
    writeFileSync(path.join(dir, 'srt.config.json'), '{"maxChars": 32}\n');
    const again = node('new-video.mjs', dir, '--name', 'Rent Story');
    expect(again.status, again.stdout + again.stderr).toBe(0);
    expect(again.stdout).toMatch(/kept     srt\.config\.json/);
    expect(again.stdout).toMatch(/kept     \.github[\\/]workflows[\\/]srt\.yml/);
    expect(read(dir, 'srt.config.json')).toBe('{"maxChars": 32}\n');
  });
  it('the scaffold exports a SRT from its cues.json with `npm run export:srt` (kit linked as kit/)', () => {
    symlinkSync(REPO, path.join(dir, 'kit'), 'dir');
    mkdirSync(path.join(dir, 'scripts'), {recursive: true});
    writeFileSync(path.join(dir, 'srt.config.json'), JSON.stringify({maxChars: 42}));
    const words = 'Rent rose 3.5% to $2,000 a month.'.split(' ').map((w, i) => ({w, start: 0.5 + i * 0.3, end: 0.76 + i * 0.3}));
    writeFileSync(path.join(dir, 'scripts/cues.json'), JSON.stringify({version: 2, events: [], lines: [], words, audio: {duration: 5}}));
    const run = spawnSync('npm', ['run', '--silent', 'export:srt'], {cwd: dir, encoding: 'utf8'});
    expect(run.status, run.stdout + run.stderr).toBe(0);
    expect(read(dir, 'out/video.srt')).toContain('Rent rose 3.5% to $2,000 a month.');
  });
  it('a fresh scaffold with no caption source yet still gets past the render hook (--if-present)', () => {
    const fresh = path.join(tmp(), 'fresh');
    expect(node('new-video.mjs', fresh, '--name', 'Fresh').status).toBe(0);
    symlinkSync(REPO, path.join(fresh, 'kit'), 'dir');
    const hook = spawnSync('node', ['kit/scripts/export_srt.mjs', '--if-present'], {cwd: fresh, encoding: 'utf8'});
    expect(hook.status, hook.stdout + hook.stderr).toBe(0);
    expect(hook.stdout).toMatch(/nothing exported/);
    expect(existsSync(path.join(fresh, 'out'))).toBe(false);
  });
});

describe('kit_init.mjs adds the SRT files to an existing video repo and keeps what is there', () => {
  it('creates srt.yml and srt.config.json; an old render.yml is kept and a hint says how to hook it up', () => {
    const dir = tmp();
    mkdirSync(path.join(dir, '.github/workflows'), {recursive: true});
    const old = 'name: Final render\njobs:\n  render:\n    uses: buildwith-manish/ios-motion-kit/.github/workflows/reusable-render.yml@reuse-v1\n';
    writeFileSync(path.join(dir, '.github/workflows/render.yml'), old);
    writeFileSync(path.join(dir, 'srt.config.json'), '{"vtt": true}\n');
    const r = node('kit_init.mjs', dir);
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.stdout).toMatch(/created  \.github[\\/]workflows[\\/]srt\.yml/);
    expect(r.stdout).toMatch(/kept     \.github[\\/]workflows[\\/]render\.yml/);
    expect(r.stdout).toMatch(/kept     srt\.config\.json/);
    expect(read(dir, '.github/workflows/render.yml')).toBe(old);
    expect(read(dir, 'srt.config.json')).toBe('{"vtt": true}\n');
    expect(r.stdout).toMatch(/does not run the SRT export before the render/);
    expect(r.stdout).toMatch(/uses: \.\/\.github\/workflows\/srt\.yml/);
    expect(existsSync(path.join(dir, '.github/workflows/qa.yml'))).toBe(true);
    expect(existsSync(path.join(dir, 'data.manifest.json'))).toBe(true);
    expect(existsSync(path.join(dir, 'package.json'))).toBe(false);
  });
  it('an empty target gets all of it and no hint; running again keeps everything', () => {
    const dir = path.join(tmp(), 'new');
    const r = node('kit_init.mjs', dir, '--tag', 'reuse-v2');
    expect(r.status, r.stdout + r.stderr).toBe(0);
    for (const f of ['.github/workflows/srt.yml', '.github/workflows/render.yml', 'srt.config.json']) expect(existsSync(path.join(dir, f))).toBe(true);
    expect(read(dir, '.github/workflows/render.yml')).toContain('reusable-render.yml@reuse-v2');
    expect(read(dir, '.github/workflows/render.yml')).toContain('needs: srt');
    expect(r.stdout).not.toMatch(/does not run the SRT export/);
    const again = node('kit_init.mjs', dir);
    expect(again.stdout).toMatch(/kept     srt\.config\.json/);
    expect(again.stdout).toMatch(/0 file\(s\) written/);
    expect(again.stdout).not.toMatch(/does not run the SRT export/);
  });
});
