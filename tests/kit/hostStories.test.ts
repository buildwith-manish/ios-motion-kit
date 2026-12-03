import {describe, expect, it} from 'vitest';
import {EXPRESSIONS, STORY_TYPES, pickExpression} from '../../src/kit/host/stories';
import type {Expression, StoryType} from '../../src/kit/host/config';

const MAP: Record<StoryType, Expression> = {
  'gap-loss': 'stunned',
  'cost-bigger-than-expected': 'worried',
  'surprise-winner': 'impressed',
  twist: 'puzzled',
  'good-news': 'relieved',
  'too-good-claim': 'sceptical',
  'win-lap': 'smug',
  other: 'calm',
};
const FALLBACKS: Partial<Record<Expression, Expression>> = {
  stunned: 'worried',
  worried: 'stunned',
  impressed: 'smug',
  smug: 'impressed',
  puzzled: 'sceptical',
  sceptical: 'puzzled',
  relieved: 'impressed',
};

describe('pickExpression', () => {
  it('maps every story type as specified', () => {
    expect(STORY_TYPES).toHaveLength(Object.keys(MAP).length);
    for (const s of STORY_TYPES) expect(pickExpression(s)).toBe(MAP[s]);
  });

  it("returns 'calm' only for 'other'", () => {
    for (const s of STORY_TYPES) if (s !== 'other') expect(pickExpression(s)).not.toBe('calm');
    expect(pickExpression('other')).toBe('calm');
  });

  it('uses the specified fallback when the mapped expression equals avoid', () => {
    for (const s of STORY_TYPES) {
      if (s === 'other') continue;
      expect(pickExpression(s, MAP[s])).toBe(FALLBACKS[MAP[s]]);
    }
  });

  it('never returns `avoid`, for every story and every avoid value except the calm/other corner', () => {
    for (const s of STORY_TYPES) {
      for (const avoid of EXPRESSIONS) {
        if (s === 'other' && avoid === 'calm') continue;
        expect(pickExpression(s, avoid)).not.toBe(avoid);
      }
    }
  });

  it("'other' with avoid = 'calm' returns 'calm' (nothing else fits)", () => {
    expect(pickExpression('other', 'calm')).toBe('calm');
  });

  it('ignores an avoid that does not match', () => {
    expect(pickExpression('gap-loss', 'smug')).toBe('stunned');
    expect(pickExpression('other', 'stunned')).toBe('calm');
  });

  it('lists exactly the config unions', () => {
    expect([...EXPRESSIONS].sort()).toEqual(['calm', 'impressed', 'puzzled', 'relieved', 'sceptical', 'smug', 'stunned', 'worried']);
    expect(new Set(STORY_TYPES).size).toBe(8);
  });
});
