/**
 * Host reaction timing: the channel signature as pure data + pure functions of seconds.
 * No React, no Remotion. The frame rate never changes a result (it is only validated), so 30 and 60 fps sample
 * the same curves. Intensity scales distances only (travel, scale kick, push-in, tilt), never a time value.
 */
import {iosEase, iosSpring, SPRING} from '../motion/ios';
import type {HostBeat} from './config';

/** Seconds from entry start to exit end. */
export const HOST_TOTAL_SECONDS = 1.55;

/** Seconds from entry start to the dissolve start (the beat's `at`). */
export const HOST_LEAD_SECONDS = 0.5;

/** Segment boundaries in seconds, relative to the entry start t0 = at - 0.50. */
export const HOST_SEGMENTS = {
  entryStart: 0,
  entryEnd: 0.35,
  holdEnd: 0.5,
  dissolveStart: 0.5,
  dissolveEnd: 0.6,
  pushStart: 0.6,
  pushEnd: 1.3,
  exitStart: 1.3,
  exitEnd: HOST_TOTAL_SECONDS,
} as const;

/** Raw motion amounts (fractions / degrees), all multiplied by intensity. */
export const HOST_MOTION = {
  /** Entry spring bounce (<= 0.10 so overshoot stays tiny). */
  entryBounce: 0.08,
  /** Entry scale starts at 1 - this. */
  entryScaleFrom: 0.08,
  /** Entry tilt start, degrees (negative = counter-clockwise). */
  entryTiltDeg: -3,
  /** Peak scale kick during the dissolve. */
  dissolveKick: 0.0125,
  /** Total push-in scale over the hold. */
  pushScale: 0.02,
} as const;

/** Absolute times (seconds) of every segment boundary for one beat. */
export interface HostTimeline {
  entryStart: number;
  entryEnd: number;
  dissolveStart: number;
  dissolveEnd: number;
  pushStart: number;
  pushEnd: number;
  exitStart: number;
  exitEnd: number;
}

/** Absolute segment times for a beat. Independent of intensity, outfit, side and expressions. */
export const hostTimeline = (beat: Pick<HostBeat, 'at'>): HostTimeline => {
  const t0 = beat.at - HOST_LEAD_SECONDS;
  const s = HOST_SEGMENTS;
  return {
    entryStart: t0 + s.entryStart,
    entryEnd: t0 + s.entryEnd,
    dissolveStart: t0 + s.dissolveStart,
    dissolveEnd: t0 + s.dissolveEnd,
    pushStart: t0 + s.pushStart,
    pushEnd: t0 + s.pushEnd,
    exitStart: t0 + s.exitStart,
    exitEnd: t0 + s.exitEnd,
  };
};

/** Everything needed to style the host for one frame. */
export interface HostState {
  /** False before entry start and from exit end on. */
  visible: boolean;
  /** Entry spring 0 -> 1 (SPRING.SNAPPY, tiny overshoot). Keeps evaluating through the hold, so there is no velocity jump. */
  entryProgress: number;
  /** Crossfade amount from -> to, 0..1, smooth and monotonic. */
  dissolve: number;
  /** Slow push-in, 0..1, ease-out. */
  push: number;
  /** Exit slide/fade, 0..1, ease-out. */
  exit: number;
  /** Entry travel multiplier: 1 = full entry offset below rest (x intensity), 0 = at rest. */
  y: number;
  /** Exit travel multiplier: 0 at rest, 1 = fully slid out. Not scaled, so the exit stays faster than the entry. */
  exitY: number;
  /** Scale multiplier around 1 (entry, dissolve kick and push-in, all x intensity). */
  scale: number;
  /** Tilt in degrees (entry only, x intensity). */
  tilt: number;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const segment = (t: number, from: number, to: number) => clamp01((t - from) / (to - from));

const clampIntensity = (i: number | undefined): number => {
  const v = i ?? 1;
  if (!Number.isFinite(v)) throw new RangeError('host: intensity must be finite');
  return clamp01(v);
};

/**
 * Pure state of one beat at `tSeconds`. `fps` is validated but never alters the result (fps-parametric by seconds).
 * @example hostState({at: 2, to: 'stunned'}, 2.0, 60).dissolve // 0 (dissolve starts exactly at `at`)
 */
export const hostState = (beat: HostBeat, tSeconds: number, fps: number): HostState => {
  if (!Number.isFinite(fps) || fps <= 0) throw new RangeError('host: fps must be > 0');
  if (!Number.isFinite(tSeconds)) throw new RangeError('host: time must be finite');
  const k = clampIntensity(beat.intensity);
  const tl = hostTimeline(beat);
  const visible = tSeconds >= tl.entryStart && tSeconds < tl.exitEnd;

  const entryProgress = iosSpring(tSeconds - tl.entryStart, SPRING.SNAPPY, {bounce: HOST_MOTION.entryBounce});
  const dissolve = iosEase(segment(tSeconds, tl.dissolveStart, tl.dissolveEnd));
  const push = iosEase(segment(tSeconds, tl.pushStart, tl.pushEnd));
  const exit = iosEase(segment(tSeconds, tl.exitStart, tl.exitEnd));

  const d = segment(tSeconds, tl.dissolveStart, tl.dissolveEnd);
  const kick = 4 * d * (1 - d); // 0 -> 1 -> 0 across the dissolve, continuous at both ends
  const scale =
    1 - HOST_MOTION.entryScaleFrom * (1 - entryProgress) * k + HOST_MOTION.dissolveKick * kick * k + HOST_MOTION.pushScale * push * k;

  return {
    visible,
    entryProgress,
    dissolve,
    push,
    exit,
    y: (1 - entryProgress) * k,
    exitY: exit,
    scale,
    tilt: HOST_MOTION.entryTiltDeg * (1 - entryProgress) * k,
  };
};

/** Throws a clear Error when two beats are closer than HOST_TOTAL_SECONDS (beats may not overlap). */
export const validateBeats = (beats: ReadonlyArray<Pick<HostBeat, 'at'>>): void => {
  const times = beats.map((b) => b.at);
  times.forEach((t) => {
    if (!Number.isFinite(t)) throw new Error(`host: beat time must be a finite number of seconds, got ${t}`);
  });
  const sorted = [...times].sort((a, b) => a - b);
  for (let i = 1; i < sorted.length; i++) {
    const gap = sorted[i] - sorted[i - 1];
    if (gap < HOST_TOTAL_SECONDS - 1e-9) {
      throw new Error(
        `host: beats at ${sorted[i - 1]}s and ${sorted[i]}s overlap (${gap.toFixed(3)}s apart); beats must be at least ${HOST_TOTAL_SECONDS}s apart`,
      );
    }
  }
};

/**
 * The one frame on which the expression changes: the beat's dissolve start (= the beat), rounded exactly like CueTrack
 * rounds cue times (Math.round(t * fps)), so the impact cue at dissolveStart plays on this same frame. Pure, fps-parametric.
 * @example hostChangeFrame({at: 2.5}, 60) // 150
 */
export const hostChangeFrame = (beat: Pick<HostBeat, 'at'>, fps: number): number => Math.round(hostTimeline(beat).dissolveStart * fps);

/**
 * Top-image opacity (0..1) at time t for the chosen expression change. 'dissolve' (default) is the ~0.1 s crossfade of
 * hostState. 'cut' is 0 before hostChangeFrame and 1 from that frame on: calm -> stunned on exactly one frame. Timing,
 * kick and push-in are the same for both. Pure.
 * @example hostExpressionAmount({at: 2, to: 'stunned'}, 2.1, 60, 'cut') // 1
 */
export const hostExpressionAmount = (beat: HostBeat, t: number, fps: number, change: 'cut' | 'dissolve' = 'dissolve'): number => {
  if (change === 'dissolve') return hostState(beat, t, fps).dissolve;
  return Math.round(t * fps) >= hostChangeFrame(beat, fps) ? 1 : 0;
};
