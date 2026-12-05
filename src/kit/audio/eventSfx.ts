import {eventFrame, snapToBeat, type SnapOptions} from '../timing/beats';
import {cue, type Cue} from './cues';
import type {SfxFamily} from './families';

/** Kinds of events in cues.json. */
export type EventKind = 'scene' | 'land';

/** A timed event (seconds). `id` only labels dropped events. */
export interface TimedEvent {
  id: string | number;
  t: number;
  kind: EventKind;
}

/** Which sound a kind plays and how loud. */
export interface EventSfxRule {
  name: SfxFamily;
  /** Linear gain 0..1 passed to the cue. */
  gain: number;
}

/** Defaults: a soft whoosh into every scene change, a soft impact on every landing. */
export const DEFAULT_EVENT_RULES: Readonly<Record<EventKind, EventSfxRule>> = {
  scene: {name: 'whoosh-soft', gain: 0.6},
  land: {name: 'impact-soft', gain: 0.85},
};

/** Existing soft hit cue with its loudest sample aligned to the supplied beat time. */
export const impactCue = (at: number): Cue => cue('impact-soft', at, {gain: 0.85, anchor: 'peak'});

/** Options for {@link eventCues}. */
export interface EventCueOptions {
  /** Composition fps. */
  fps: number;
  /** Frames the sound starts BEFORE the hit so its transient lands on it. Default 2. */
  leadFrames?: number;
  /** Per-kind overrides of {@link DEFAULT_EVENT_RULES}. */
  rules?: Partial<Record<EventKind, Partial<EventSfxRule>>>;
  /** Minimum seconds between two sound starts, across kinds; the later one is dropped. Default 0.12. */
  minSpacing?: number;
  /** Snap each hit to a beat grid (seconds, ascending) before the lead is applied. */
  snap?: SnapOptions & {grid: readonly number[]};
}

/** Why an event did not get a sound. */
export interface DroppedEvent {
  id: string | number;
  reason: 'unknown-kind' | 'spacing';
  detail: string;
}

/**
 * Turns events into SFX cues that land ON the hit: the hit time is optionally snapped to the beat grid, rounded to a whole frame,
 * and the cue starts `leadFrames` earlier (never before 0). Kinds map to kit SFX families with a per-kind gain. Events closer than
 * `minSpacing` to the previous kept sound are dropped, so sounds never stack. Pure and deterministic: events are ordered by
 * (t, original index), and the earlier sound wins a clash.
 * @example const {cues} = eventCues(events, {fps: 60}); <CueTrack cues={cues} fps={60} />
 */
export const eventCues = (events: readonly TimedEvent[], options: EventCueOptions): {cues: Cue[]; dropped: DroppedEvent[]} => {
  const {fps, leadFrames = 2, minSpacing = 0.12, snap} = options;
  const dropped: DroppedEvent[] = [];
  const rule = (k: EventKind): EventSfxRule => ({...DEFAULT_EVENT_RULES[k], ...options.rules?.[k]});
  const ordered = events.map((e, i) => ({e, i})).sort((a, b) => a.e.t - b.e.t || a.i - b.i);
  const cues: Cue[] = [];
  let last = -Infinity;
  for (const {e} of ordered) {
    if (!(e.kind in DEFAULT_EVENT_RULES)) {
      dropped.push({id: e.id, reason: 'unknown-kind', detail: `kind "${String(e.kind)}" has no sound`});
      continue;
    }
    const hit = snap ? snapToBeat(e.t, snap.grid, snap) : e.t;
    const at = Math.max(0, eventFrame(hit, fps) - leadFrames) / fps;
    if (at - last < minSpacing - 1e-9) {
      dropped.push({id: e.id, reason: 'spacing', detail: `${at.toFixed(3)} s is ${(at - last).toFixed(3)} s after the previous sound (min ${minSpacing} s)`});
      continue;
    }
    const r = rule(e.kind);
    cues.push(cue(r.name, at, {gain: r.gain}));
    last = at;
  }
  return {cues, dropped};
};
