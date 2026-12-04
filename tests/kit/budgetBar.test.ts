import React from 'react';
import {readFileSync} from 'node:fs';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe, expect, it} from 'vitest';
import {fittedSegmentBarWidth, segmentBarLayout} from '../../src/kit/charts/segmentBar';
import {CANVAS, createTheme, safeRect} from '../../src/kit/tokens';
import {
  BUDGET_BAR_MIN_SLIVER_FRACTION, budgetBarHeroOf, budgetBarHeroRect, budgetBarLayout, budgetBarNeededDuration, budgetBarSpec, budgetBarTimeline,
  validateBudgetBar,
} from '../../src/kit/scenes/budgetBar';
import {BudgetBarScene} from '../../src/kit/scenes/budgetBarScene';
import {BUDGET_DEMO_SCENES} from '../../src/kit/scenes/BudgetDemo';
import {SCENE_DEMO_SCENES} from '../../src/kit/scenes/SceneDemo';
import {layoutSceneSequence} from '../../src/kit/scenes/sequence';
import {ChartsDemoFrame} from '../../src/kit/demo/ChartsDemo';
import type {BudgetBarSceneData, SceneDefinition} from '../../src/kit/scenes/types';
import {EPISODE_REQUIRED_FIELDS, EPISODE_SCENE_TYPES} from '../../src/kit/project/sceneTypes';

const sample = (over: Partial<BudgetBarSceneData> = {}): BudgetBarSceneData => ({
  id: 'b', type: 'budgetBar', duration: 7, title: 'T', total: 1000,
  segments: [{id: 'a', label: 'A', value: 400}, {id: 'b2', label: 'B', value: 300}, {id: 'left', label: 'Left', value: 'remainder'}],
  hero: 'left',
  ...over,
});

const check = (over: Partial<BudgetBarSceneData>) => validateBudgetBar(sample(over) as SceneDefinition);
const themes = [CANVAS.landscape30, CANVAS.vertical30].map((canvas) => createTheme({canvas}));

describe('budgetBar validation', () => {
  it('accepts the sample and the demo scenes', () => {
    expect(() => validateBudgetBar(sample() as SceneDefinition)).not.toThrow();
    for (const s of BUDGET_DEMO_SCENES) expect(() => validateBudgetBar(s)).not.toThrow();
    expect(() => layoutSceneSequence(BUDGET_DEMO_SCENES)).not.toThrow();
  });
  it('names the scene and the field in every error', () => {
    expect(() => check({title: ' '})).toThrow(/Scene "b" \(budgetBar\): title is required/);
    expect(() => check({segments: []})).toThrow(/Scene "b" \(budgetBar\): segments needs 2 to 8 entries \(got 0\)/);
    const one = {id: 'x', label: 'X', value: 1};
    expect(() => check({segments: [one]})).toThrow(/segments needs 2 to 8/);
    expect(() => check({segments: Array.from({length: 9}, (_, i) => ({id: `s${i}`, label: `S${i}`, value: 1}))})).toThrow(/got 9/);
    expect(() => check({segments: [{id: 'a', label: 'A', value: 1}, {id: 'a', label: 'B', value: 2}]})).toThrow(/used twice/);
    expect(() => check({segments: [{id: 'a', label: '', value: 1}, one]})).toThrow(/segments\[0\] \("a"\)\.label is required/);
    expect(() => check({segments: [{id: 'a', label: 'A', value: Number.NaN}, one]})).toThrow(/value must be a finite number or "remainder"/);
    expect(() => check({hero: 'nope'})).toThrow(/hero "nope" is not a segment id/);
  });
  it('reuses resolveSegmentValues for the arithmetic', () => {
    expect(() => check({total: 0})).toThrow(/total must be a finite number > 0/);
    // With a fixed hero (no 'remainder') the parts can add up to more than the total.
    expect(() => check({hero: 'a', segments: [{id: 'a', label: 'A', value: 600}, {id: 'b2', label: 'B', value: 600}]})).toThrow(/add up to more than the total/);
    expect(() => check({segments: [{id: 'a', label: 'A', value: -5}, {id: 'left', label: 'L', value: 'remainder'}]})).toThrow(/cannot be negative/);
    // A 'remainder' segment with an explicit hero elsewhere is the only non-hero remainder: resolveSegmentValues rejects it.
    expect(() => validateBudgetBar({...sample({hero: 'b2'}), segments: [{id: 'a', label: 'A', value: 'remainder'}, {id: 'b2', label: 'B', value: 100}]} as SceneDefinition)).toThrow(/Only the hero segment can use 'remainder'/);
  });
  it('rejects bad sliver settings, magnifier without a hero and a bad format', () => {
    expect(() => check({minSliverPx: -1})).toThrow(/minSliverPx must be a finite number >= 0/);
    expect(() => check({minSliverFraction: 1.5})).toThrow(/minSliverFraction must be a number from 0 to 1/);
    expect(() => check({hero: undefined, segments: [{id: 'a', label: 'A', value: 400}, {id: 'b2', label: 'B', value: 600}], magnifier: true})).toThrow(/need a hero segment/);
    expect(() => check({format: 'nope' as never})).toThrow(/format must be a preset name/);
    expect(() => check({totalLabel: ' '})).toThrow(/totalLabel must be a non-empty string/);
  });
  it('requires enough duration to settle and hold', () => {
    const need = budgetBarNeededDuration(sample());
    expect(() => check({duration: need - 0.5})).toThrow(new RegExp(`needs at least ${need.toFixed(2)} s`));
    expect(() => check({duration: need})).not.toThrow();
    expect(budgetBarNeededDuration(sample({magnifier: true}))).toBeGreaterThan(need);
  });
  it('leaves other scene types alone', () => {
    expect(() => validateBudgetBar({id: 'x', type: 'hook', duration: 3, title: 'T'} as SceneDefinition)).not.toThrow();
  });
});

describe('budgetBar spec and defaults', () => {
  it('turns the remainder into the hero and applies the 4 % minimum sliver by default', () => {
    const spec = budgetBarSpec(sample({hero: undefined}));
    expect(spec.hero).toBe('left');
    expect(spec.minSliverFraction).toBe(BUDGET_BAR_MIN_SLIVER_FRACTION);
    expect(BUDGET_BAR_MIN_SLIVER_FRACTION).toBe(0.04);
    expect(budgetBarHeroOf(sample({hero: undefined}))).toBe('left');
  });
  it('keeps the minimum sliver off without a hero, and lets a scene override it', () => {
    const plain = budgetBarSpec(sample({hero: undefined, segments: [{id: 'a', label: 'A', value: 400}, {id: 'b2', label: 'B', value: 600}]}));
    expect(plain.hero).toBeUndefined();
    expect(plain.minSliverFraction).toBeUndefined();
    expect(budgetBarSpec(sample({minSliverFraction: 0})).minSliverFraction).toBe(0);
    expect(budgetBarSpec(sample({minSliverPx: 24})).minSliverPx).toBe(24);
  });
  it('clamps a tiny remainder up to the minimum and reports the sliver as active', () => {
    const tiny = sample({segments: [{id: 'a', label: 'A', value: 975}, {id: 'left', label: 'Left', value: 'remainder'}]});
    const L = budgetBarLayout(themes[0], tiny);
    expect(L.hero?.clamped).toBe(true);
    expect(L.showMagnifier).toBe(false);
    expect(budgetBarLayout(themes[0], {...tiny, magnifier: true}).showMagnifier).toBe(true);
    expect(budgetBarLayout(themes[0], sample({magnifier: true})).showMagnifier).toBe(false); // nothing to magnify
  });
});

describe('budgetBar layout and hero rect', () => {
  it('keeps every block inside the title-safe area, in both canvases', () => {
    for (const theme of themes) {
      const L = budgetBarLayout(theme, sample());
      const safe = safeRect(theme, 'title');
      for (const r of [L.title, L.card, L.bar, ...(L.caption ? [L.caption] : [])]) {
        expect(r.x).toBeGreaterThanOrEqual(safe.left - 1e-6);
        expect(r.x + r.width).toBeLessThanOrEqual(safe.left + safe.width + 1e-6);
        expect(r.y).toBeGreaterThanOrEqual(safe.top - 1e-6);
        expect(r.y + r.height).toBeLessThanOrEqual(safe.top + safe.height + 1e-6);
      }
    }
  });
  it('stacks title, card, bar and caption without overlaps', () => {
    const L = budgetBarLayout(themes[0], sample({totalLabel: 'Monthly budget'}));
    expect(L.caption).not.toBeNull();
    expect(L.card.y).toBeGreaterThanOrEqual(L.title.y + L.title.height);
    expect(L.bar.y).toBeGreaterThanOrEqual(L.card.y + L.card.height);
    expect(L.caption!.y).toBeGreaterThanOrEqual(L.bar.y + L.bar.height);
  });
  it('places the hero rect on the real bar, matching the bar layout', () => {
    const theme = themes[0];
    const scene = sample();
    const L = budgetBarLayout(theme, scene);
    const rect = budgetBarHeroRect(theme, scene)!;
    expect(rect.height).toBe(L.bar.barHeight);
    expect(rect.y).toBe(L.bar.y + L.bar.topRoom);
    expect(rect.x).toBeCloseTo(L.bar.x + L.hero!.x);
    expect(rect.width).toBeCloseTo(L.hero!.width);
    expect(rect.x + rect.width).toBeCloseTo(L.bar.x + L.bar.drawnWidth, 6);
  });
  it('is the overflow past the total mark for a negative remainder, and undefined without a hero', () => {
    const neg = sample({segments: [{id: 'a', label: 'A', value: 700}, {id: 'b2', label: 'B', value: 500}, {id: 'left', label: 'Left', value: 'remainder'}]});
    const L = budgetBarLayout(themes[0], neg);
    const rect = budgetBarHeroRect(themes[0], neg)!;
    expect(L.hero?.value).toBe(-200);
    expect(rect.width).toBeGreaterThan(0);
    expect(rect.x + rect.width).toBeCloseTo(L.bar.x + L.bar.drawnWidth, 6);
    expect(budgetBarHeroRect(themes[1], sample({hero: undefined, segments: [{id: 'a', label: 'A', value: 400}, {id: 'b2', label: 'B', value: 600}]}))).toBeUndefined();
  });
  it('fits an overflow inside the bar box (SegmentBar shrinks its layout to the box, the rect follows)', () => {
    const scene = sample({segments: [{id: 'a', label: 'A', value: 3000}, {id: 'left', label: 'Left', value: 'remainder'}]});
    const L = budgetBarLayout(themes[0], scene);
    const spec = budgetBarSpec(scene);
    const fitted = fittedSegmentBarWidth(spec, L.bar.width);
    expect(L.bar.drawnWidth).toBeCloseTo(L.bar.width, 6);
    expect(segmentBarLayout(spec, fitted).extent).toBeLessThanOrEqual(L.bar.width + 1e-6);
    const rect = budgetBarHeroRect(themes[0], scene)!;
    expect(rect.x + rect.width).toBeCloseTo(L.bar.x + L.bar.width, 6);
  });
  it('grows the magnifier room only when the callout is drawn', () => {
    const tiny = sample({segments: [{id: 'a', label: 'A', value: 975}, {id: 'left', label: 'Left', value: 'remainder'}]});
    const without = budgetBarLayout(themes[0], tiny);
    const withMag = budgetBarLayout(themes[0], {...tiny, magnifier: true});
    expect(without.bar.topRoom).toBe(0);
    expect(withMag.bar.topRoom).toBeGreaterThan(0);
  });
});

describe('budgetBar timeline', () => {
  it('starts the bar after the card and settles before the caption', () => {
    const tl = budgetBarTimeline(4, 2, true);
    expect(tl.title).toBeCloseTo(2.05);
    expect(tl.card).toBeGreaterThan(tl.title);
    expect(tl.barStart).toBeGreaterThan(tl.card);
    expect(tl.settle).toBeGreaterThan(tl.barStart);
    expect(tl.caption).toBeGreaterThan(tl.settle);
    expect(tl.rollAt).toBeLessThan(tl.settle);
  });
  it('is a pure function of its inputs', () => {
    expect(budgetBarTimeline(3, 1)).toEqual(budgetBarTimeline(3, 1));
    expect(budgetBarTimeline(3, 1, true).barStart).toBeGreaterThan(budgetBarTimeline(3, 1, false).barStart);
  });
});

describe('budgetBar scene', () => {
  const render = (theme: ReturnType<typeof createTheme>, scene: BudgetBarSceneData, time = 6): string =>
    renderToStaticMarkup(React.createElement(BudgetBarScene, {frame: Math.round(time * theme.canvas.fps), start: 0, theme, scene}));

  it('draws the title, the hero figure, the segments and the caption, with no NaN', () => {
    for (const theme of themes) {
      const html = render(theme, sample({title: 'Where it goes', totalLabel: 'Monthly budget'}));
      expect(html).toContain('Where it goes');
      expect(html).toContain('Monthly budget');
      expect(html).toContain('data-kit-role="hero"');
      for (const label of ['A', 'B', 'Left']) expect(html).toContain(label);
      expect(html).not.toContain('NaN');
    }
  });
  it('shows the true hero value even when the minimum sliver made it wider, and the magnifier names it', () => {
    const segments: BudgetBarSceneData['segments'] = [{id: 'a', label: 'Housing', value: 1750}, {id: 'b2', label: 'Food', value: 980}, {id: 't', label: 'Transport', value: 615}, {id: 'c', label: 'Care', value: 590}, {id: 'left', label: 'Left', value: 'remainder'}];
    const L = budgetBarLayout(themes[0], sample({total: 4000, segments, format: 'usd', magnifier: true}));
    expect(L.hero?.value).toBe(65);
    expect(L.hero?.clamped).toBe(true);
    expect(L.showMagnifier).toBe(true);
    const html = render(themes[0], sample({total: 4000, segments, format: 'usd', magnifier: true}), 9);
    expect(html).toContain('$65');
    expect(html).toContain('$65 · 1.6%');
    expect(html).toContain('1.6% of $4,000');
  });
  it('marks a negative remainder with a minus and a down arrow', () => {
    const scene = sample({total: 4000, format: 'usd', segments: [{id: 'a', label: 'A', value: 1900}, {id: 'b2', label: 'B', value: 890}, {id: 't', label: 'C', value: 640}, {id: 'c', label: 'D', value: 770}, {id: 'left', label: 'Over', value: 'remainder'}]});
    const html = render(themes[0], scene);
    expect(html).toContain('−$200');
    expect(html).toContain('<svg'); // the kit arrow icon
    expect(html).toContain('% over');
  });
});

describe('budgetBar registration', () => {
  it('is in the episode scene types, with matching required fields', () => {
    expect([...EPISODE_SCENE_TYPES]).toContain('budgetBar');
    expect(EPISODE_REQUIRED_FIELDS.budgetBar).toEqual(['title', 'total', 'segments']);
    const src = readFileSync('src/kit/scenes/types.ts', 'utf8');
    const block = /export interface BudgetBarSceneData extends SceneBase \{(.*?)\n\}/s.exec(src)?.[1] ?? '';
    const fields = [...block.matchAll(/^ {2}(\w+): /gm)].map((f) => f[1]).filter((f) => f !== 'type');
    expect(fields).toEqual([...EPISODE_REQUIRED_FIELDS.budgetBar]);
  });
  it('renders the charts demo SegmentBar slide (the QA motion audit renders every slide)', () => {
    expect(() => renderToStaticMarkup(React.createElement(ChartsDemoFrame, {frame: 34, theme: themes[0]}))).not.toThrow();
  });
  it('registers the demo in the scenes suite', () => {
    expect((SCENE_DEMO_SCENES as readonly SceneDefinition[]).filter((s) => s.type === 'budgetBar').map((s) => s.id)).toEqual(['budget-normal', 'budget-tiny', 'budget-negative']);
    expect(() => layoutSceneSequence(SCENE_DEMO_SCENES)).not.toThrow();
  });
});
