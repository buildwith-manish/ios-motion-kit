import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe, expect, it} from 'vitest';
import {CANVAS, createTheme} from '../../src/kit/tokens';
import {RankCard} from '../../src/kit/reveal/RankCard';
import {RevealStack} from '../../src/kit/reveal/RevealStack';
import {StatCard} from '../../src/kit/scenes/templates';
import {RankRevealScene} from '../../src/kit/scenes/rankRevealScene';
import {
  revealStackCurrentIndex,
  revealStackGeometry,
  revealStackState,
  revealStackVariation,
} from '../../src/kit/reveal/revealStack';

describe('RevealStack geometry', () => {
  it('scales, offsets and fades monotonically with depth, clamped to maxVisibleDepth', () => {
    const rows = [0, 1, 2, 3, 4].map((depth) => revealStackGeometry(depth, {maxVisibleDepth: 3}));
    for (let i = 1; i < 4; i++) {
      expect(rows[i].scale).toBeLessThan(rows[i - 1].scale);
      expect(rows[i].y).toBeGreaterThan(rows[i - 1].y);
      expect(rows[i].opacity).toBeLessThan(rows[i - 1].opacity);
    }
    expect(rows[3].depth).toBe(3);
    expect(rows[4].depth).toBe(3);
    expect(rows[4]).toEqual(rows[3]);
  });

  it('uses a top rail above and a bottom rail below for vertical variants', () => {
    const top = revealStackGeometry(2, {orientation: 'topRail'});
    const bottom = revealStackGeometry(2, {orientation: 'bottomRail'});
    expect(top.y).toBeLessThan(0);
    expect(bottom.y).toBeGreaterThan(0);
    expect(top.opacity).toBeGreaterThan(revealStackGeometry(2).opacity);
    expect(bottom.opacity).toBe(top.opacity);
  });
});

describe('RevealStack timing', () => {
  const times = [1, 2, 3];
  it('finds the last reveal whose time has passed', () => {
    expect(revealStackCurrentIndex(times, 0.5)).toBe(-1);
    expect(revealStackCurrentIndex(times, 1)).toBe(0);
    expect(revealStackCurrentIndex(times, 2.5)).toBe(1);
    expect(revealStackCurrentIndex(times, 4)).toBe(2);
  });

  it('slams the new top in and springs the previous card back one depth', () => {
    const before = revealStackState(2, 1, times);
    const landing = revealStackState(2.01, 1, times);
    const moving = revealStackState(2.35, 1, times);
    const settled = revealStackState(3.5, 1, times);
    expect(before.cards[1].enter).toBe(0);
    expect(landing.cards[1].enter).toBeGreaterThan(0);
    expect(moving.cards[0].depth).toBeGreaterThan(0);
    expect(moving.cards[0].depth).toBeLessThan(1);
    expect(settled.cards[0].depth).toBeGreaterThan(0.95);
    expect(settled.cards[1].depth).toBe(0);
  });

  it('is deterministic and exposes the previous card as depth 0 before its move starts', () => {
    const a = revealStackState(2.2, 1, times, {variation: 'alternate'});
    const b = revealStackState(2.2, 1, times, {variation: 'alternate'});
    expect(a).toEqual(b);
    expect(a.cards[0].depth).toBeGreaterThan(0);
    expect(a.cards[1].depth).toBe(0);
    expect(a.camera.direction).toBe(a.cards[1].calloutSide === 'left' ? -1 : 1);
  });
});

describe('RevealStack variation and slots', () => {
  it('alternates callout side and camera push direction by card index', () => {
    expect(revealStackVariation(0, 'alternate')).toEqual({calloutSide: 'left', direction: -1});
    expect(revealStackVariation(1, 'alternate')).toEqual({calloutSide: 'right', direction: 1});
    expect(revealStackVariation(2, 'left')).toEqual({calloutSide: 'left', direction: -1});
    expect(revealStackVariation(2, 'none')).toEqual({calloutSide: 'none', direction: 0});
  });

  it('renders RankCard slots and the optional MonogramTile tint border', () => {
    const theme = createTheme({canvas: CANVAS.landscape30});
    const markup = renderToStaticMarkup(
      React.createElement(RankCard, {
        theme,
        rank: '#1',
        monogram: {id: 'sample', label: 'S', borderTint: 'a'},
        title: 'Sample title',
        heroNumber: '42',
        children: React.createElement('span', null, 'extra'),
      }),
    );
    expect(markup).toContain('#1');
    expect(markup).toContain('Sample title');
    expect(markup).toContain('42');
    expect(markup).toContain('extra');
    expect(markup).toContain(theme.colors.tint.a);
    expect(markup).toContain('data-kit-role="monogram-tile"');
  });

  it('renders a deterministic stack of React slot items', () => {
    const theme = createTheme({canvas: CANVAS.vertical30});
    const markup = renderToStaticMarkup(
      React.createElement(RevealStack, {
        frame: Math.round(2.2 * CANVAS.vertical30.fps),
        theme,
        currentIndex: 1,
        revealTimes: [1, 2],
        width: 900,
        height: 700,
        orientation: 'bottomRail',
        variation: 'alternate',
        items: [
          {id: 'a', content: 'A'},
          {id: 'b', content: 'B', callout: 'callout'},
        ],
      }),
    );
    expect(markup).toContain('A');
    expect(markup).toContain('B');
    expect(markup).toContain('callout');
    expect(markup).toContain('data-kit-role="hero"');
    expect(markup).toMatch(/right:\s*4%/);
    expect(markup).not.toMatch(/right:\s*100%/);
  });

  it('keeps stack opt-in on stat and countdown ranking scenes', () => {
    const theme = createTheme({canvas: CANVAS.landscape30});
    const stat = renderToStaticMarkup(
      React.createElement(StatCard, {
        frame: Math.round(1.2 * CANVAS.landscape30.fps),
        start: 0,
        theme,
        label: 'Total',
        value: 120,
        from: 90,
        stack: true,
      }),
    );
    expect(stat).toContain('FROM');
    expect(stat).toContain('NOW');
    const scene = {
      id: 'stack-rank',
      type: 'ranking',
      duration: 20,
      title: 'Stack ranking',
      stack: true,
      rail: true,
      items: [
        {id: 'a', name: 'Alpha', value: 1},
        {id: 'b', name: 'Bravo', value: 2},
        {id: 'c', name: 'Charlie', value: 3},
      ],
    } as const;
    const rank = renderToStaticMarkup(
      React.createElement(RankRevealScene, {
        frame: Math.round(2.5 * CANVAS.landscape30.fps),
        start: 0,
        theme,
        scene,
      }),
    );
    expect(rank).toContain('data-kit-role="monogram-tile"');
    expect(rank).toContain('data-kit-role="rail"');
  });
});
