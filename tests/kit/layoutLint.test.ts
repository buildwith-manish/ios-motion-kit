import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';

const rulesPath = '../../scripts/kit_layout_lint_rules.mjs';
const load = async () => (await import(/* @vite-ignore */ rulesPath)) as {lintFrame: (f: unknown, c: unknown) => Array<{rule: string}>; checkConfig: (c: unknown) => Array<{rule: string}>};
const cfg = {...JSON.parse(readFileSync('scripts/kit_layout_lint.config.json', 'utf8')), frame: {width: 1920, height: 1080}};
const box = (l: number, t: number, w: number, h: number) => ({left: l, top: t, right: l + w, bottom: t + h});
const it1 = (role: string, b: ReturnType<typeof box>, size = 40, path = role) => ({role, path, label: role, box: b, size, opacity: 1, ignored: false});
const rules = async (frame: {texts?: unknown[]; items?: unknown[]}) => (await load()).lintFrame({texts: [], items: [], ...frame}, cfg).map((f) => f.rule).sort();

describe('layout lint rules', () => {
  it('default config: hero zone is >= 60% of the frame', async () => expect((await load()).checkConfig(cfg)).toEqual([]));
  it('clean frame', async () => expect(await rules({items: [it1('hero', box(200, 300, 900, 300), 160), it1('label', box(200, 700, 300, 60), 40)]})).toEqual([]));
  it('text under 28 px', async () => expect(await rules({texts: [{path: 'a', text: 'tiny', size: 24, opacity: 1, ignored: false}]})).toEqual(['text-floor']));
  it('label under 36, hero outside 120-200', async () => expect(await rules({items: [it1('label', box(200, 700, 300, 60), 30), it1('hero', box(200, 300, 900, 300), 220)]})).toEqual(['hero-size', 'label-min']));
  it('hero outside the hero zone', async () => expect(await rules({items: [it1('hero', box(1500, 60, 400, 200), 160)]})).toContain('hero-zone'));
  it('more than 3 secondary elements', async () => expect(await rules({items: [0, 1, 2, 3].map((i) => it1('secondary', box(100 + i * 300, 400, 200, 100), 40, `s${i}`))})).toEqual(['max-secondary']));
  it('rail / footer strip overlap', async () => expect(await rules({items: [it1('secondary', box(1300, 60, 300, 40), 40, 'a'), it1('secondary', box(300, 990, 300, 40), 40, 'b')]})).toEqual(['strip-overlap', 'strip-overlap']));
  it('two elements overlapping, but a nested child is fine', async () => {
    expect(await rules({items: [it1('secondary', box(300, 400, 300, 100), 40, 'a:0'), it1('chip', box(400, 420, 300, 100), 40, 'b:1')]})).toEqual(['overlap']);
    expect(await rules({items: [it1('secondary', box(300, 400, 300, 100), 40, 'a:0'), it1('label', box(310, 410, 100, 40), 40, 'a:0/b:0')]})).toEqual([]);
  });
  it('chips one at a time', async () => expect(await rules({items: [it1('chip', box(100, 400, 200, 80), 40, 'c1'), it1('chip', box(500, 400, 200, 80), 40, 'c2')]})).toEqual(['chips-one-at-a-time']));
});

describe('maxSimultaneous', () => {
  const sim = async (items: unknown[], c: unknown = cfg) => ((await import(/* @vite-ignore */ rulesPath)) as {checkMaxSimultaneous: (i: unknown[], c: unknown) => {skipped: boolean; findings: Array<{rule: string}>}}).checkMaxSimultaneous(items, c);
  const sec = (i: number, opacity = 1, role = 'secondary') => ({...it1(role, box(0, 0, 10, 10), 40, `s${i}`), opacity});
  it('default config key is 3', () => expect(cfg.maxSimultaneous).toBe(3));
  it('3 secondary is fine, 4 flags', async () => {
    expect((await sim([0, 1, 2].map((i) => sec(i)))).findings).toEqual([]);
    expect((await sim([0, 1, 2, 3].map((i) => sec(i)))).findings.map((f) => f.rule)).toEqual(['max-simultaneous']);
  });
  it('faint (opacity <= 0.5), hero, rail and footer do not count', async () => {
    const items = [sec(0), sec(1), sec(2), sec(3, 0.5), sec(4, 1, 'hero'), sec(5, 1, 'rail'), sec(6, 1, 'footer')];
    expect((await sim(items)).findings).toEqual([]);
  });
  it('honours a lower configured max', async () => expect((await sim([sec(0), sec(1)], {...cfg, maxSimultaneous: 1})).findings).toHaveLength(1));
  it('no roles: skipped with no findings', async () => expect(await sim([])).toEqual({skipped: true, findings: []}));
});

type BF = {counts: Record<string, number>; findings: Array<{rule: string; level: string}>; info: Array<{rule: string}>};
const budget = async () => (await import(/* @vite-ignore */ rulesPath)) as {budgetFrame: (f: unknown, c: unknown, o?: unknown) => BF; worstBudget: (f: unknown) => Record<string, {max: number; time: number}>};
const R = (role: string, n: number) => Array.from({length: n}, (_, i) => ({role, path: `${role}${i}`, opacity: 1, ignored: false}));
const T = (n: number, tagged = true) => Array.from({length: n}, (_, i) => ({block: `b${i}${tagged}`, tagged, label: `t${i}`, opacity: 1, ignored: false}));
const FX = (kinds: string[]) => kinds.map((kind, i) => ({kind, path: `e${i}`, opacity: 1, ignored: false}));

describe('scene budget', () => {
  it('a count equal to the limit passes (tie)', async () => {
    const r = (await budget()).budgetFrame({roles: [...R('hero', 1), ...R('secondary', 3), ...R('rail', 1), ...R('footer', 1)], effects: FX(['blur', 'glow']), texts: T(6)}, cfg);
    expect(r.findings).toEqual([]);
    expect(r.counts).toEqual({hero: 1, secondary: 3, rail: 1, footer: 1, effects: 2, textBlocks: 6});
  });
  it('over the limit warns per metric, not an error by default', async () => {
    const r = (await budget()).budgetFrame({roles: [...R('hero', 2), ...R('secondary', 4), ...R('rail', 2), ...R('footer', 2)], effects: FX(['blur', 'glow', '3d']), texts: T(7)}, cfg);
    expect(r.findings.map((f) => f.rule).sort()).toEqual(['budget-effects', 'budget-footer', 'budget-hero', 'budget-rail', 'budget-secondary', 'budget-textBlocks']);
    expect(new Set(r.findings.map((f) => f.level))).toEqual(new Set(['warn']));
  });
  it('hidden, ignored and faint elements and unknown effects do not count; one block counts once', async () => {
    const r = (await budget()).budgetFrame({roles: [{role: 'hero', path: 'a', opacity: 0.2, ignored: false}, {role: 'hero', path: 'b', opacity: 1, ignored: true}], effects: [...FX(['sparkle']), {kind: 'blur', path: 'x', opacity: 1, ignored: false}, {kind: 'blur', path: 'x', opacity: 1, ignored: false}], texts: [{block: 'same', tagged: true, opacity: 1, ignored: false}, {block: 'same', tagged: true, opacity: 1, ignored: false}]}, cfg);
    expect(r.counts).toMatchObject({hero: 0, effects: 1, textBlocks: 1});
  });
  it('untagged text blocks are info, once each, never findings', async () => {
    const r = (await budget()).budgetFrame({texts: [...T(2, false), ...T(1, true)]}, cfg);
    expect(r.info.map((i) => i.rule)).toEqual(['untagged', 'untagged']);
    expect(r.findings).toEqual([]);
  });
  it('strict turns warnings into errors (opts or config); limits are overridable', async () => {
    const f = {roles: R('hero', 2)};
    expect((await budget()).budgetFrame(f, cfg, {strict: true}).findings[0].level).toBe('error');
    expect((await budget()).budgetFrame(f, {...cfg, strict: true}).findings[0].level).toBe('error');
    expect((await budget()).budgetFrame(f, {...cfg, budget: {hero: 2}}).findings).toEqual([]);
  });
  it('worstBudget keeps the max and the earliest frame on a tie', async () => {
    expect((await budget()).worstBudget([{time: 1, counts: {hero: 1}}, {time: 2, counts: {hero: 3}}, {time: 3, counts: {hero: 3}}])).toEqual({hero: {max: 3, time: 2}});
  });
});
