import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {CueTrack} from '../audio/CueTrack';
import {CameraRig} from '../camera/CameraRig';
import {DepthLayer, DepthLayers} from '../camera/DepthLayers';
import {gatedTravelBlur} from '../motion/ios';
import {px, unit} from '../tokens/helpers';
import type {Theme} from '../tokens/types';
import type {HostBeat, ExpressionChange, HostLibrary, Presentation} from './config';
import {hostCues} from './cues';
import {hostBehindBox, hostBoxHeight, hostCameraKeyframes} from './depth';
import {HostFigure} from './parts/HostFigure';
import {HOST_TOKENS} from './tokens';
import {hostExpressionAmount, hostState, validateBeats} from './timing';

export interface HostReactionProps {
  /** Reactions, in seconds. Two beats closer than HOST_TOTAL_SECONDS (1.55 s) throw. */
  beats: readonly HostBeat[];
  /** outfit -> expression -> image src. */
  library: HostLibrary;
  /** 'card' (default) or 'cutout'. Same motion for both. */
  presentation?: Presentation;
  theme: Theme;
  /** Disable the derived sound cues. */
  muteAudio?: boolean;
  /**
   * Opt-in depth stage, default false (existing output is unchanged). Wraps the figure (near layer) and `behind` (far
   * layer) in a CameraRig slow push-in with DepthLayers parallax, so the figure moves a little differently from what is
   * behind it. The motion timing is unchanged; the push spans the first beat's start to the last beat's end.
   */
  depth?: boolean;
  /**
   * Content that sits on a layer BEHIND the figure, normally the big number. HostReaction places it (tokens.ts
   * behind*): on wide canvases beside the figure with its lower inner corner tucked behind the shoulder, on narrow
   * canvases just above the head. Sized by its own content; right/left of the box follows the first beat's side.
   * Rendered without camera motion when `depth` is off.
   */
  behind?: React.ReactNode;
  /**
   * How the expression changes on the beat. 'dissolve' (default, existing output unchanged): ~0.1 s crossfade. 'cut':
   * calm -> stunned on exactly one frame (hostChangeFrame), the same frame as the quiet impact cue. Timing, kick and
   * push-in are identical for both.
   */
  expressionChange?: ExpressionChange;
}

interface ResolvedBeat {
  beat: HostBeat;
  srcFrom: string;
  srcTo: string;
}

const resolveBeats = (beats: readonly HostBeat[], library: HostLibrary): ResolvedBeat[] => {
  validateBeats(beats);
  const outfits = Object.keys(library);
  return beats.map((beat) => {
    const outfit = beat.outfit ?? outfits[0];
    const set = outfit === undefined ? undefined : library[outfit];
    if (!set) throw new Error(`HostReaction: library has no outfit "${outfit}" (beat at ${beat.at}s). Outfits: ${outfits.join(', ') || 'none'}`);
    const from = beat.from ?? 'calm';
    const srcFrom = set[from];
    const srcTo = set[beat.to];
    if (!srcFrom) throw new Error(`HostReaction: outfit "${outfit}" has no "${from}" image (beat at ${beat.at}s)`);
    if (!srcTo) throw new Error(`HostReaction: outfit "${outfit}" has no "${beat.to}" image (beat at ${beat.at}s)`);
    return {beat, srcFrom, srcTo};
  });
};

/** Vertical offset in canvas px: entry rise (x intensity) plus exit slide. Used for placement and for travel blur. */
const offsetY = (beat: HostBeat, t: number, fps: number, theme: Theme, boxHeight: number): number => {
  const s = hostState(beat, t, fps);
  return s.y * px(theme, HOST_TOKENS.entryTravel) + s.exitY * boxHeight;
};

const BeatLayer: React.FC<{item: ResolvedBeat; presentation: Presentation; theme: Theme; expressionChange: ExpressionChange}> = ({item, presentation, theme, expressionChange}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const {beat, srcFrom, srcTo} = item;
  const t = frame / fps;
  const s = hostState(beat, t, fps);
  if (!s.visible) return null;

  // card: about 38% of canvas height, 16:9 box. cutout: about 55-60% of canvas height, near-square box (bleeds off
  // the bottom). Either way, never wider than the canvas minus both side margins (narrow/vertical canvases).
  const isCutout = presentation === 'cutout';
  const boxHeight = hostBoxHeight(presentation, width, height, px(theme, HOST_TOKENS.sideMargin));
  const y = offsetY(beat, t, fps, theme, boxHeight);
  const vy = y - offsetY(beat, t - 1 / fps, fps, theme, boxHeight);
  // directional-speed gate: zero at <= 1 px/frame, capped, and only while travelling (entry and exit)
  const blur = Math.min(HOST_TOKENS.blurMax, gatedTravelBlur(Math.abs(vy), fps));
  const side = (beat.side ?? 'right') === 'left' ? 'left' : 'right';

  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <div
        data-kit-role="host-reaction"
        style={{
          position: 'absolute',
          // cutout: bleed the box's bottom edge past the canvas (hides the flat torso cut off-frame, bottom-anchored
          // in a corner); card stays flush with the bottom.
          bottom: isCutout ? -px(theme, HOST_TOKENS.cutoutBleed) : 0,
          [side]: px(theme, HOST_TOKENS.sideMargin),
          transformOrigin: '50% 100%',
          transform: `translateY(${y}px) rotate(${s.tilt}deg) scale(${s.scale})`,
          opacity: 1 - s.exit,
          filter: blur > 0.01 ? `blur(${blur}px)` : undefined,
        }}
      >
        <HostFigure srcFrom={srcFrom} srcTo={srcTo} dissolve={hostExpressionAmount(beat, t, fps, expressionChange)} presentation={presentation} theme={theme} boxHeight={boxHeight} />
      </div>
    </AbsoluteFill>
  );
};

const BehindLayer: React.FC<{presentation: Presentation; side: 'left' | 'right'; theme: Theme; children: React.ReactNode}> = ({presentation, side, theme, children}) => {
  const {width, height} = useVideoConfig();
  const box = hostBehindBox(presentation, side, width, height, px(theme, HOST_TOKENS.sideMargin), unit(theme));
  const justify = box.align === 'center' ? 'center' : box.side === 'right' ? 'flex-end' : 'flex-start';
  return (
    <div
      data-kit-role="host-behind"
      style={{position: 'absolute', left: box.left, top: box.top, width: box.width, height: box.height, display: 'flex', alignItems: 'flex-end', justifyContent: justify, pointerEvents: 'none'}}
    >
      {children}
    </div>
  );
};

const firstSide = (beats: readonly HostBeat[]): 'left' | 'right' => {
  const first = beats.reduce<HostBeat | undefined>((a, b) => (a === undefined || b.at < a.at ? b : a), undefined);
  return (first?.side ?? 'right') === 'left' ? 'left' : 'right';
};

/** Camera push + parallax: the behind layer is far, the figure near. Only mounted when `depth` is on. */
const DepthStage: React.FC<{beats: readonly HostBeat[]; presentation: Presentation; theme: Theme; behind?: React.ReactNode; children: React.ReactNode}> = ({beats, presentation, theme, behind, children}) => {
  const frame = useCurrentFrame();
  const {height} = useVideoConfig();
  const u = unit(theme);
  const keyframes = useMemo(() => hostCameraKeyframes(beats, height, u), [beats, height, u]);
  return (
    <CameraRig frame={frame} keyframes={keyframes} theme={theme}>
      {(cam) => (
        <DepthLayers camera={cam.state} frame={frame} theme={theme}>
          <DepthLayer depth={HOST_TOKENS.behindDepth}>
            {behind === undefined ? null : (
              <BehindLayer presentation={presentation} side={firstSide(beats)} theme={theme}>
                {behind}
              </BehindLayer>
            )}
          </DepthLayer>
          <DepthLayer depth={HOST_TOKENS.figureDepth}>{children}</DepthLayer>
        </DepthLayers>
      )}
    </CameraRig>
  );
};

/**
 * Host reaction moments: for each beat the host rises in `from` (default calm), dissolves to `to` on the beat, holds
 * with a slow push-in, then slides out. The motion is the channel signature and is identical in every video; only the
 * beats and library change. Pure function of frame. Sound cues come from the timeline (see hostCues) unless `muteAudio`.
 *
 * Note: the layer has a transform, opacity and (briefly) blur, which makes it a backdrop root, so in 'card' mode the
 * Glass fill shows without the backdrop blur of what is behind it.
 * @example <HostReaction beats={[{at: 4.2, to: 'stunned'}]} library={library} presentation="card" theme={theme} />
 */
export const HostReaction: React.FC<HostReactionProps> = ({beats, library, presentation = 'card', theme, muteAudio = false, depth = false, behind, expressionChange = 'dissolve'}) => {
  const {fps} = useVideoConfig();
  const items = useMemo(() => resolveBeats(beats, library), [beats, library]);
  const cues = useMemo(() => hostCues(beats), [beats]);
  const figures = items.map((item, i) => <BeatLayer key={`${i}-${item.beat.at}`} item={item} presentation={presentation} theme={theme} expressionChange={expressionChange} />);
  const audio = muteAudio ? null : <CueTrack cues={cues} fps={fps} />;
  if (depth) {
    return (
      <>
        <DepthStage beats={beats} presentation={presentation} theme={theme} behind={behind}>
          {figures}
        </DepthStage>
        {audio}
      </>
    );
  }
  return (
    <>
      {behind === undefined ? null : (
        <BehindLayer presentation={presentation} side={firstSide(beats)} theme={theme}>
          {behind}
        </BehindLayer>
      )}
      {figures}
      {audio}
    </>
  );
};
