import type {Rect} from '../transitions/types';
import type {SceneMorphKind, ScenePlacement} from '../scenes/types';
import {sharedElement, type SharedElementState} from './sharedElement';

/** Scene prop `morph`: an element with this id sits at `fromRect` in this scene and at `toRect` in the scene linked to it. */
export interface SceneMorph {
  id: string;
  fromRect: Rect;
  toRect: Rect;
  kind?: SceneMorphKind;
}

export interface MorphLink {
  id: string;
  from: Rect;
  to: Rect;
  kind?: SceneMorphKind;
}

/** Two adjacent scenes link when their morph ids match: from = outgoing.fromRect, to = incoming.toRect. */
export const resolveMorphLink = (outgoing?: SceneMorph, incoming?: SceneMorph): MorphLink | undefined => {
  if (!outgoing || !incoming || outgoing.id !== incoming.id) return undefined;
  const link = {id: outgoing.id, from: outgoing.fromRect, to: incoming.toRect};
  return outgoing.kind === 'numberToBar' || incoming.kind === 'numberToBar' ? {...link, kind: 'numberToBar'} : link;
};

export interface RectMorphAt {
  id: string;
  state: SharedElementState;
  kind?: 'rect';
}

export interface NumberToBarMorphAt {
  id: string;
  state: SharedElementState;
  kind: 'numberToBar';
  fromRect: Rect;
  toRect: Rect;
  start: number;
  duration: number;
}

export type MorphAt = RectMorphAt | NumberToBarMorphAt;

const morphOf = (p: ScenePlacement | undefined): SceneMorph | undefined => (p?.scene as {morph?: SceneMorph} | undefined)?.morph;

/**
 * Where the linked element is at `time` (seconds): morphing during a linked transition window, otherwise at rest
 * (outgoing scene at fromRect when it links forward, incoming scene at toRect; a scene with no forward link rests at toRect).
 */
export const morphAt = (placements: readonly ScenePlacement[], frame: number, fps: number): MorphAt | undefined => {
  const time = frame / fps;
  const i = placements.findIndex(({start, end}) => time >= start && time < end);
  const index = i < 0 ? (time < (placements[0]?.start ?? 0) ? 0 : placements.length - 1) : i;
  const cur = placements[index];
  const here = morphOf(cur);
  if (!cur || !here) return undefined;
  const t = cur.transition;
  const link = resolveMorphLink(here, morphOf(placements[index + 1]));
  if (link && t) {
    const state = sharedElement({from: link.from, to: link.to, frame, fps, start: t.start, duration: t.duration, spring: {response: t.response, curve: t.curve}});
    if (link.kind === 'numberToBar') return {id: link.id, state, kind: link.kind, fromRect: link.from, toRect: link.to, start: t.start, duration: t.duration};
    return {id: link.id, state};
  }
  const prevLink = resolveMorphLink(morphOf(placements[index - 1]), here);
  const rect = link ? link.from : (prevLink?.to ?? here.toRect);
  const state = sharedElement({from: rect, to: rect, frame, fps});
  const prevTransition = placements[index - 1]?.transition;
  if (prevLink?.kind === 'numberToBar' && prevTransition) {
    return {id: here.id, state, kind: prevLink.kind, fromRect: prevLink.from, toRect: prevLink.to, start: prevTransition.start, duration: prevTransition.duration};
  }
  return {id: here.id, state};
};
