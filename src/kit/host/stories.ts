/** Story type -> host expression. Pure, video-agnostic. */
import type {Expression, StoryType} from './config';

/** Every story type, in the order of the StoryType union. */
export const STORY_TYPES = [
  'gap-loss',
  'cost-bigger-than-expected',
  'surprise-winner',
  'twist',
  'good-news',
  'too-good-claim',
  'win-lap',
  'other',
] as const satisfies readonly StoryType[];

/** Every expression, in the order of the Expression union. */
export const EXPRESSIONS = [
  'calm',
  'stunned',
  'worried',
  'puzzled',
  'impressed',
  'relieved',
  'sceptical',
  'smug',
] as const satisfies readonly Expression[];

const MAPPED: Record<StoryType, Expression> = {
  'gap-loss': 'stunned',
  'cost-bigger-than-expected': 'worried',
  'surprise-winner': 'impressed',
  twist: 'puzzled',
  'good-news': 'relieved',
  'too-good-claim': 'sceptical',
  'win-lap': 'smug',
  other: 'calm',
};

/** Used when the mapped expression equals `avoid` (e.g. the same face twice in a row). 'calm' has none. */
const FALLBACK: Partial<Record<Expression, Expression>> = {
  stunned: 'worried',
  worried: 'stunned',
  impressed: 'smug',
  smug: 'impressed',
  puzzled: 'sceptical',
  sceptical: 'puzzled',
  relieved: 'impressed',
};

/**
 * Expression for a story. 'calm' is returned only for 'other'. If the mapped expression equals `avoid`, its fallback
 * is returned instead; 'other' with avoid = 'calm' still returns 'calm' (nothing else fits).
 * @example pickExpression('gap-loss') // 'stunned'
 * @example pickExpression('gap-loss', 'stunned') // 'worried'
 */
export const pickExpression = (story: StoryType, avoid?: Expression): Expression => {
  const mapped = MAPPED[story];
  if (avoid === undefined || mapped !== avoid) return mapped;
  return FALLBACK[mapped] ?? mapped;
};
