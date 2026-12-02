import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe, expect, it} from 'vitest';
import {CANVAS, createTheme, safeRect, space, unit} from '../../src/kit/tokens';
import type {Canvas} from '../../src/kit/tokens/types';
import {rankDemoScenes} from '../../src/kit/scenes/RankDemo';
import {RankRevealScene, RANK_DIM_TO} from '../../src/kit/scenes/rankRevealScene';
import {emphasisFloor} from '../../src/kit/charts/emphasis';
import {rankRevealLayout} from '../../src/kit/scenes/rankRevealLayout';
import {layoutSceneSequence} from '../../src/kit/scenes/sequence';
import {isRankReveal, MAX_RANK_ITEMS, RANK_HOLD, RANK_PUSH_TO, rankHeroMotion, rankRevealMotion, rankRowIdle, rankTimeline, resolveRankReveal, validateRankReveal} from '../../src/kit/scenes/rankReveal';
import type {RankingSceneData, SceneDefinition} from '../../src/kit/scenes/types';

const items = (n: number) => Array.from({length: n}, (_, i) => ({id: `i${i}`, name: `Item ${i}`, value: 100 + i * 10}));
const base: RankingSceneData = {id: 'r', type: 'ranking', duration: 30, title: 'Top things', items: items(5)};
const check = (extra: Record<string, unknown>) => validateRankReveal({...base, ...extra} as SceneDefinition);

describe('ranking countdown validation', () => {
  it('keeps the original Ticker form working', () => {
    const old = {id: 'o', type: 'ranking', duration: 6, title: 'T', data: [{at: 0.5, rows: [{id: 'a', label: 'A', value: 3}]}]} as SceneDefinition;
    expect(() => validateRankReveal(old)).not.toThrow();
    expect(() => layoutSceneSequence([old])).not.toThrow();
    expect(isRankReveal(old as RankingSceneData)).toBe(false);
  });
  it('ignores other scene types', () => {
    expect(() => validateRankReveal({id: 'x', type: 'hook', duration: 3, title: 'a'})).not.toThrow();
  });
  it('rejects countdown-only fields on the original form', () => {
    const old = {id: 'o', type: 'ranking', duration: 6, title: 'T', data: []};
    expect(() => validateRankReveal({...old, count: 5} as unknown as SceneDefinition)).toThrow(/Scene "o" \(ranking\): count needs items/);
    expect(() => validateRankReveal({...old, better: 'lower'} as unknown as SceneDefinition)).toThrow(/better needs items/);
  });
  it('accepts 3 to 10 items and rejects other counts', () => {
    for (const n of [3, 7, 10]) expect(() => check({items: items(n), count: undefined})).not.toThrow();
    expect(() => check({items: items(2)})).toThrow(/items needs 3 to 10 entries \(got 2\)/);
    expect(() => check({items: items(MAX_RANK_ITEMS + 1)})).toThrow(/items needs 3 to 10 entries \(got 11\)/);
    expect(() => check({items: []})).toThrow(/got 0/);
  });
  it('rejects blank or duplicate ids, blank names and non-finite values, naming the item', () => {
    const it = items(4);
    expect(() => check({items: it.map((x, i) => (i === 1 ? {...x, id: ' '} : x))})).toThrow(/items\[1\]\.id is required/);
    expect(() => check({items: it.map((x, i) => (i === 2 ? {...x, id: 'i0'} : x))})).toThrow(/items\[2\]\.id "i0" is used twice/);
    expect(() => check({items: it.map((x, i) => (i === 3 ? {...x, name: ''} : x))})).toThrow(/items\[3\] \("i3"\)\.name is required/);
    expect(() => check({items: it.map((x, i) => (i === 0 ? {...x, value: NaN} : x))})).toThrow(/items\[0\] \("i0"\)\.value must be a finite number/);
    expect(() => check({items: it.map((x, i) => (i === 1 ? {...x, value: Infinity} : x))})).toThrow(/items\[1\].*finite/);
    expect(() => check({items: it.map((x, i) => (i === 1 ? {...x, value: '5'} : x))})).toThrow(/items\[1\].*finite/);
  });
  it('checks icon and region', () => {
    const it = items(3);
    const one = (extra: Record<string, unknown>) => check({items: it.map((x, i) => (i === 0 ? {...x, ...extra} : x))});
    expect(() => one({icon: 'map-pin'})).not.toThrow();
    expect(() => one({icon: 'not-an-icon'})).toThrow(/icon "not-an-icon" is not a kit icon name/);
    expect(() => one({region: 'TX'})).not.toThrow();
    expect(() => one({region: 'Colorado'})).not.toThrow();
    expect(() => one({region: {city: 'Austin', state: 'TX'}})).not.toThrow();
    expect(() => one({region: {city: 'Austin'}})).not.toThrow();
    expect(() => one({region: 'Narnia'})).toThrow(/region "Narnia" is not a US state/);
    expect(() => one({region: {city: ' '}})).toThrow(/region\.city is required/);
    expect(() => one({region: {city: 'Austin', state: 'ZZ'}})).toThrow(/region\.state "ZZ"/);
    expect(() => one({region: 5})).toThrow(/region must be a state string/);
  });
  it('checks count, better and format', () => {
    expect(() => check({count: 3})).not.toThrow();
    expect(() => check({count: 5})).not.toThrow();
    expect(() => check({count: 2})).toThrow(/count must be a whole number from 3 to 10/);
    expect(() => check({count: 11})).toThrow(/count must be a whole number from 3 to 10/);
    expect(() => check({count: 4.5})).toThrow(/whole number/);
    expect(() => check({count: 6})).toThrow(/count 6 is more than the 5 items given/);
    expect(() => check({better: 'lower'})).not.toThrow();
    expect(() => check({better: 'best'})).toThrow(/better must be "higher" or "lower"/);
    expect(() => check({format: 'usd'})).not.toThrow();
    expect(() => check({format: 'nope'})).toThrow(/format must be a preset name/);
  });
  it('requires a title in the countdown form', () => {
    expect(() => check({title: ' '})).toThrow(/title is required/);
  });
  it('runs from layoutSceneSequence and names the scene', () => {
    expect(() => layoutSceneSequence([{...base, items: items(2)} as SceneDefinition])).toThrow(/Scene "r" \(ranking\)/);
    expect(() => layoutSceneSequence([base as SceneDefinition])).not.toThrow();
  });
});

describe('resolveRankReveal', () => {
  it('ranks by value, highest first, not by the order given', () => {
    const r = resolveRankReveal({items: [{id: 'a', name: 'A', value: 5}, {id: 'b', name: 'B', value: 9}, {id: 'c', name: 'C', value: 7}]});
    expect(r.ranked.map((x) => [x.item.id, x.rank])).toEqual([['b', 1], ['c', 2], ['a', 3]]);
    expect(r.revealOrder.map((x) => x.item.id)).toEqual(['a', 'c', 'b']);
  });
  it('lower is better flips the order', () => {
    const r = resolveRankReveal({better: 'lower', items: [{id: 'a', name: 'A', value: 5}, {id: 'b', name: 'B', value: 9}, {id: 'c', name: 'C', value: 7}]});
    expect(r.ranked.map((x) => x.item.id)).toEqual(['a', 'c', 'b']);
  });
  it('keeps the top `count` and breaks ties by the order given', () => {
    const r = resolveRankReveal({count: 3, items: [{id: 'a', name: 'A', value: 5}, {id: 'b', name: 'B', value: 5}, {id: 'c', name: 'C', value: 9}, {id: 'd', name: 'D', value: 1}]});
    expect(r.ranked.map((x) => x.item.id)).toEqual(['c', 'a', 'b']);
    expect(r.count).toBe(3);
  });
  it('is pure: the input is not changed', () => {
    const input = items(5);
    const copy = JSON.stringify(input);
    resolveRankReveal({items: input});
    expect(JSON.stringify(input)).toBe(copy);
  });
});

describe('rank countdown layout', () => {
  const long = (n: number) => Array.from({length: n}, (_, i) => ({id: `i${i}`, name: i % 3 === 0 ? 'A very long item name that has to be fitted or cut' : `Item ${i}`, value: 1000 + i * 137.5, icon: i % 2 ? 'map-pin' : undefined, region: i === 0 ? 'Texas' : i === 1 ? {city: 'Austin', state: 'TX'} : undefined}));
  for (const [label, canvas] of [['16:9', CANVAS.landscape30], ['9:16', CANVAS.vertical30]] as const) {
    for (const n of [3, 5, 10]) {
      it(`${label}, ${n} items: header and main fit the title-safe area, rows stay at the text floor`, () => {
        const theme = createTheme({canvas});
        const scene = {...base, items: long(n), format: {decimals: 1}} as RankingSceneData;
        const L = rankRevealLayout(theme, scene, resolveRankReveal(scene));
        expect(L.totalH).toBeLessThanOrEqual(L.safeH + 1e-6);
        expect(L.rowFont).toBeGreaterThanOrEqual(28 * unit(theme) - 1e-6);
        expect(L.rowNameW).toBeGreaterThan(0);
        expect(L.heroH).toBeGreaterThan(0);
        expect(L.listOffset).toBeGreaterThanOrEqual(0);
        if (L.portrait) expect(L.heroH + L.gap + L.listH).toBeLessThanOrEqual(L.mainH + 1e-6);
      });
    }
  }
  it('keeps the header band free for the CountdownRail corner', () => {
    const theme = createTheme({canvas: CANVAS.landscape30});
    const scene = {...base, items: items(5)} as RankingSceneData;
    const L = rankRevealLayout(theme, scene, resolveRankReveal(scene));
    expect(L.titleW + L.gap + L.railW).toBeLessThanOrEqual(safeRect(theme, 'title').width + 1e-6);
    expect(L.headerH).toBeGreaterThanOrEqual(L.railH);
  });
});

describe('RankRevealScene render smoke (markup only)', () => {
  const html = (canvas: Canvas, scene: RankingSceneData, t: number) => {
    const theme = createTheme({canvas});
    return renderToStaticMarkup(React.createElement(RankRevealScene, {frame: Math.round(t * canvas.fps), start: 0, theme, scene}));
  };
  const scene = {...base, items: items(5), rail: true} as RankingSceneData;
  const tl = rankTimeline(5);
  for (const canvas of [CANVAS.landscape30, CANVAS.vertical30]) {
    it(`renders before, during and after the reveals at ${canvas.width}x${canvas.height}`, () => {
      for (const t of [0, tl.reveals[0] + 0.5, tl.reveals[2] + 0.1, tl.hero + 0.3, tl.end + 2]) expect(() => html(canvas, scene, t)).not.toThrow();
      const first = html(canvas, scene, tl.reveals[0] + 1.2);
      expect(first).toContain('#5');
      expect(first).toContain('Item 0');
      const last = html(canvas, scene, tl.end + 1);
      expect(last).toContain('#1');
      expect(last).toContain('Item 4');
    });
  }
  it('draws a state locator for a state region and a pin chip for a city', () => {
    const state = {...base, items: items(3).map((x, i) => (i === 2 ? {...x, region: 'TX'} : x))} as RankingSceneData;
    const tlx = rankTimeline(3);
    expect(html(CANVAS.landscape30, state, tlx.hero + 1.2)).toContain('>TX<');
    const city = {...base, items: items(3).map((x, i) => (i === 2 ? {...x, region: {city: 'Austin', state: 'TX'}} : x))} as RankingSceneData;
    expect(html(CANVAS.landscape30, city, tlx.hero + 1.2)).toContain('Austin, TX');
  });
});

describe('rank countdown source uses tokens only', () => {
  it('has no hard-coded colours in the scene, layout or helper files', async () => {
    const {readFileSync} = await import('node:fs');
    for (const f of ['rankRevealScene.tsx', 'rankRevealLayout.ts', 'rankReveal.ts']) {
      const src = readFileSync(`src/kit/scenes/${f}`, 'utf8');
      expect(src.match(/#[0-9a-fA-F]{3,8}\b(?![^\n]*\/\/)/g)?.filter((m) => !/^#(\{|\d+$)/.test(m)) ?? [], f).toEqual([]);
      expect(/\b(rgb|hsl)a?\(\s*\d/.test(src), f).toBe(false);
    }
  });
});

describe('rank countdown timing', () => {
  const onBeat = (t: number, beat: number) => Math.abs(t / beat - Math.round(t / beat)) < 1e-9;
  it('puts every reveal on the beat grid, last place first, #1 last', () => {
    for (const timing of [undefined, 'steady', 'quick', 'dramatic', {beat: 0.4, every: 2, lead: 3, heroPause: 2}] as const) {
      const tl = rankTimeline(7, 0, timing);
      expect(tl.reveals).toHaveLength(7);
      tl.reveals.forEach((t, i) => {
        expect(onBeat(t, tl.beat)).toBe(true);
        if (i) expect(t).toBeGreaterThan(tl.reveals[i - 1]);
      });
      expect(tl.hero).toBe(tl.reveals[6]);
      expect(tl.end).toBeGreaterThan(tl.hero);
    }
  });
  it('counts from the scene start', () => {
    const a = rankTimeline(5, 0, 'quick');
    const b = rankTimeline(5, 10, 'quick');
    b.reveals.forEach((t, i) => expect(t - 10).toBeCloseTo(a.reveals[i], 9));
  });
  it('presets differ: quick < steady < dramatic', () => {
    const span = (p: 'quick' | 'steady' | 'dramatic') => rankTimeline(10, 0, p).end;
    expect(span('quick')).toBeLessThan(span('steady'));
    expect(span('steady')).toBeLessThan(span('dramatic'));
  });
  it('gives #1 a longer pause than the other steps', () => {
    const tl = rankTimeline(5, 0, {beat: 0.5, every: 2, lead: 2, heroPause: 2});
    expect(tl.reveals[4] - tl.reveals[3]).toBeCloseTo(2, 9);
    expect(tl.reveals[3] - tl.reveals[2]).toBeCloseTo(1, 9);
  });
  it('validates timing and names the field', () => {
    expect(() => check({timing: 'quick'})).not.toThrow();
    expect(() => check({timing: {beat: 0.5, every: 2}})).not.toThrow();
    expect(() => check({timing: 'slowest'})).toThrow(/timing "slowest" is not a preset/);
    expect(() => check({timing: {beat: 0.1}})).toThrow(/timing\.beat is seconds per beat/);
    expect(() => check({timing: {every: 0}})).toThrow(/timing\.every/);
    expect(() => check({timing: {every: 1.5}})).toThrow(/timing\.every/);
    expect(() => check({timing: {lead: 0}})).toThrow(/timing\.lead/);
    expect(() => check({timing: {heroPause: 9}})).toThrow(/timing\.heroPause/);
    expect(() => check({timing: {beat: 0.25, lead: 2}})).toThrow(/at least 0.8 s/);
    expect(() => check({timing: 7})).toThrow(/timing must be a preset name/);
  });
  it('rejects a duration that is too short, with the minimum', () => {
    const need = rankTimeline(5, 0).end + RANK_HOLD;
    expect(() => check({duration: need})).not.toThrow();
    expect(() => check({duration: need - 0.5})).toThrow(new RegExp(`needs at least ${need.toFixed(2)} s`));
    expect(() => check({duration: 5, count: 4, timing: 'quick'})).toThrow(/too short for 4 reveals/);
  });
  it('countdown-only timing is rejected on the original form', () => {
    expect(() => validateRankReveal({id: 'o', type: 'ranking', duration: 6, title: 'T', data: [], timing: 'quick'} as unknown as SceneDefinition)).toThrow(/timing needs items/);
  });
});

describe('rank countdown motion (pure)', () => {
  const m = (t: number) => rankRevealMotion(t, 0, 20, 5);
  const tl = rankTimeline(5, 0);
  it('is a pure function of time', () => {
    expect(JSON.stringify(m(7.3))).toBe(JSON.stringify(m(7.3)));
  });
  it('enters in order: title, hero card, list card', () => {
    const t = tl.cards + 0.1;
    expect(m(t).heroCard).toBeGreaterThan(m(t).listCard);
    expect(m(0.3).title).toBeGreaterThan(m(0.3).heroCard);
  });
  it('dims the other rows and lands the #1 ring only after #1 is revealed', () => {
    expect(m(tl.hero - 0.5).dim).toBe(0);
    expect(m(tl.hero - 0.5).ring).toBe(0);
    expect(m(tl.hero + 1.5).dim).toBeGreaterThan(0.99);
    expect(m(tl.hero + 1.5).ring).toBeGreaterThan(0.9);
    expect(Math.max(...[0.1, 0.2, 0.3, 0.4].map((d) => m(tl.hero + d).pulse))).toBeGreaterThan(0.1);
  });
  it('pushes the camera slowly from #1 to the end of the scene, never beyond RANK_PUSH_TO', () => {
    expect(m(tl.hero - 1).camera).toBe(1);
    expect(m(tl.hero + 1).camera).toBeGreaterThan(1);
    expect(m(tl.hero + 1).camera).toBeLessThan(m(19).camera);
    for (const t of [0, 5, 12, 19.9, 40]) expect(m(t).camera).toBeLessThanOrEqual(RANK_PUSH_TO + 1e-12);
    expect(m(40).camera).toBeCloseTo(RANK_PUSH_TO, 6);
  });
  it('idle loop: still before landing, then every row moves on its own period and phase', () => {
    expect(m(0.5).idle.rows.every((v) => v === 0)).toBe(true);
    const late = m(tl.end + 3.37).idle;
    const vals = late.rows.map((v) => Math.round(v * 1e6));
    expect(new Set(vals).size).toBe(vals.length);
    const pairs = Array.from({length: 5}, (_, i) => rankRowIdle(i + 1).join('/'));
    expect(new Set(pairs).size).toBe(5);
    expect(late.rows.every((v) => Math.abs(v) <= 1)).toBe(true);
  });
  it('hero motion: value rolls longer for #1, entrances run name, shape, value in order', () => {
    expect(rankHeroMotion(5, 5, true).rollFor).toBeGreaterThan(rankHeroMotion(5, 5, false).rollFor);
    const h = rankHeroMotion(5.2, 5, false);
    expect(h.name).toBeGreaterThan(h.shape);
    expect(h.shape).toBeGreaterThan(h.value);
    expect(rankHeroMotion(4.9, 5, true)).toMatchObject({rank: 0, name: 0, value: 0, pulse: 0});
  });
});

describe('rank demo', () => {
  it('both sample datasets are valid and have the expected item counts', () => {
    for (const [dataset, n] of [['ten', 10], ['five', 5]] as const) {
      const scenes = rankDemoScenes(dataset);
      expect(() => layoutSceneSequence(scenes)).not.toThrow();
      expect(resolveRankReveal(scenes[0] as RankingSceneData).count).toBe(n);
      expect(resolveRankReveal(scenes[0] as RankingSceneData).ranked[0].rank).toBe(1);
    }
  });
});

describe('rank countdown polish: one tint, readable chip, hierarchy', () => {
  const sc = {...base, items: items(5), rail: true} as RankingSceneData;
  const tl5 = rankTimeline(5);
  const out = (canvas: Canvas, t: number) => {
    const theme = createTheme({canvas});
    return {theme, markup: renderToStaticMarkup(React.createElement(RankRevealScene, {frame: Math.round(t * canvas.fps), start: 0, theme, scene: sc}))};
  };
  const styleOf = (markup: string, text: string): string[] => [...markup.matchAll(new RegExp(`<div style="([^"]*)">${text}</div>`, 'g'))].map((m) => m[1]);
  for (const canvas of [CANVAS.landscape30, CANVAS.vertical30]) {
    it(`${canvas.width}x${canvas.height}: the number on the filled #1 chip is onAccent, not the default white`, () => {
      const {theme, markup} = out(canvas, tl5.end + 1);
      const chips = styleOf(markup, '1').filter((st) => st.includes(`background:${theme.colors.accent}`));
      expect(chips.length).toBeGreaterThan(0);
      for (const st of chips) {
        expect(st).toContain(`color:${theme.colors.onAccent}`);
        expect(st).not.toContain(`color:${theme.colors.text.primary}`);
      }
    });
    it(`${canvas.width}x${canvas.height}: ranks 2 to 5 get neutral glass discs (list and rail) and no accent`, () => {
      const {theme, markup} = out(canvas, tl5.end + 1);
      for (const r of ['2', '3', '4', '5']) {
        const chips = styleOf(markup, r).filter((st) => st.includes('border-radius:50%'));
        // two circles per rank: the list chip and the rail circle
        expect(chips.length, `rank ${r}`).toBe(2);
        for (const st of chips) {
          expect(st).toContain(`background:${theme.glass.chip.fillFrom}`);
          expect(st).toContain(theme.glass.chip.rimFrom);
          expect(st).not.toContain(theme.colors.accent);
          expect(st).toContain(`color:${theme.colors.text.primary}`);
        }
      }
    });
    it(`${canvas.width}x${canvas.height}: the hero rank number is primary text, not accent`, () => {
      const {theme, markup} = out(canvas, tl5.reveals[4] + 0.5);
      const big = styleOf(markup, '#1');
      expect(big.length).toBeGreaterThan(0);
      for (const st of big) {
        expect(st).toContain(`color:${theme.colors.text.primary}`);
        expect(st).not.toContain(theme.colors.accent);
      }
    });
  }
  it('the dim target stays at or above the emphasis floor', () => {
    const theme = createTheme({canvas: CANVAS.landscape30});
    expect(emphasisFloor(theme, RANK_DIM_TO)).toBeGreaterThanOrEqual(0.55);
    expect(RANK_DIM_TO).toBeGreaterThanOrEqual(0.55);
  });
  it('rows have the same padding left and right: the amount ends as far from the edge as the rank circle starts', () => {
    for (const canvas of [CANVAS.landscape30, CANVAS.vertical30]) {
      for (const n of [3, 5, 10]) {
        const theme = createTheme({canvas});
        const scene = {...base, items: items(n).map((x, i) => ({...x, icon: i === 0 ? 'map-pin' : undefined})), format: {decimals: 1}} as RankingSceneData;
        const L = rankRevealLayout(theme, scene, resolveRankReveal(scene));
        const used = 2 * L.rowPad + L.rowChipW + L.rowNameW + L.rowValueW + (L.rowIcon ? L.rowIcon + L.colGap : 0) + 2 * L.colGap;
        expect(used).toBeCloseTo(L.listW - 2 * L.listPad, 6);
        expect(L.rowPad).toBeGreaterThanOrEqual(space(theme, 4) - 1e-9);
      }
    }
  });
  it('state map: the current tile is accent with an onAccent label, the other tiles are very faint, and there is no legend', () => {
    const theme = createTheme({canvas: CANVAS.landscape30});
    const st = {...base, items: items(3).map((x, i) => (i === 2 ? {...x, region: 'TX'} : x))} as RankingSceneData;
    const markup = renderToStaticMarkup(React.createElement(RankRevealScene, {frame: Math.round((rankTimeline(3).hero + 1.2) * 30), start: 0, theme, scene: st}));
    const tile = [...markup.matchAll(/<div style="([^"]*)">TX<\/div>/g)].map((m) => m[1]);
    expect(tile).toHaveLength(1);
    expect(tile[0]).toContain(`background:${theme.colors.accent}`);
    expect(tile[0]).toContain(`color:${theme.colors.onAccent}`);
    expect(tile[0]).toMatch(/scale\(2\.[4-5]/);
    expect(markup).toContain('rgba(207,214,222,0.12)');
    expect(markup).not.toMatch(/legend/i);
  });
  it('camera push: at full scale every edge of the block, so the title and the rail too, is inside the title-safe area', () => {
    for (const canvas of [CANVAS.landscape30, CANVAS.vertical30]) {
      for (const n of [3, 5, 10]) {
        const theme = createTheme({canvas});
        const scene = {...base, items: items(n), rail: true} as RankingSceneData;
        const L = rankRevealLayout(theme, scene, resolveRankReveal(scene));
        const safe = safeRect(theme, 'title');
        const cx = L.box.left + L.box.width / 2;
        const cy = L.box.top + L.box.height / 2;
        const left = cx - (L.box.width * RANK_PUSH_TO) / 2;
        const right = cx + (L.box.width * RANK_PUSH_TO) / 2;
        const top = cy - (L.box.height * RANK_PUSH_TO) / 2;
        const bottom = cy + (L.box.height * RANK_PUSH_TO) / 2;
        expect(left).toBeGreaterThanOrEqual(safe.left - 1e-6);
        expect(top).toBeGreaterThanOrEqual(safe.top - 1e-6);
        expect(right).toBeLessThanOrEqual(safe.left + safe.width + 1e-6);
        expect(bottom).toBeLessThanOrEqual(safe.top + safe.height + 1e-6);
        // the title sits at the top-left of the block: its pushed corner stays inside too
        expect(cx + (L.box.left - cx) * RANK_PUSH_TO).toBeGreaterThanOrEqual(safe.left - 1e-6);
        expect(cy + (L.box.top + L.headerH - L.titleH - cy) * RANK_PUSH_TO).toBeGreaterThanOrEqual(safe.top - 1e-6);
      }
    }
  });
});
