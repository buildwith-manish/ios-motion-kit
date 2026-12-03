/** Facial expressions a host library can provide. 'calm' is the base every other expression is edited from. */
export type Expression = 'calm' | 'stunned' | 'worried' | 'puzzled' | 'impressed' | 'relieved' | 'sceptical' | 'smug';

/** outfit -> expression -> image src. Not every outfit needs every expression. */
export type HostLibrary = Record<string, Partial<Record<Expression, string>>>;

/** One reaction. Times are in seconds; timing is identical for every beat. */
export interface HostBeat {
  /** Second at which the reaction LANDS (the dissolve starts 0.05 s earlier). */
  at: number;
  /** Expression shown on entry. Default 'calm'. */
  from?: Expression;
  /** Expression dissolved to on the beat. */
  to: Expression;
  /** Side of the canvas the figure sits on. Default 'right'. */
  side?: 'left' | 'right';
  /** 0..1, default 1. Scales entry travel, scale kick and push-in. Never changes timing. */
  intensity?: number;
  /** Key into the HostLibrary. Default: first key of the library. */
  outfit?: string;
}

/** 'cutout': transparent PNG with hairline edge and soft shadow. 'card': image clipped inside a rounded Glass card. */
export type Presentation = 'cutout' | 'card';

/** What happened in the story; mapped to an expression by pickExpression. */
export type StoryType =
  | 'gap-loss'
  | 'cost-bigger-than-expected'
  | 'surprise-winner'
  | 'twist'
  | 'good-news'
  | 'too-good-claim'
  | 'win-lap'
  | 'other';

/** How the expression changes on the beat: 'dissolve' (default, the signature) or 'cut' (hard swap at the crossfade midpoint; comparison demos only). */
export type HostSwap = 'dissolve' | 'cut';
