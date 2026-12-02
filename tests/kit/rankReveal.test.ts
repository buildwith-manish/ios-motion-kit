import {describe, expect, it} from 'vitest';
import {layoutSceneSequence} from '../../src/kit/scenes/sequence';
import {isRankReveal, MAX_RANK_ITEMS, resolveRankReveal, validateRankReveal} from '../../src/kit/scenes/rankReveal';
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
