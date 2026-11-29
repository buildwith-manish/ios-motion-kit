import React from 'react';
import {Composition, useCurrentFrame} from 'remotion';
import {CueTrack, cue, eventCues, type Cue} from '../audio';
import {Atmosphere} from '../background';
import {CANVAS, createTheme, safeRect, space, textStyle, ThemeProvider, unit} from '../tokens';
import {safeText} from '../tokens/contrast';
import type {Canvas} from '../tokens/types';
import {snapToBeat} from '../timing/beats';
import {beatGridFromCues, wordsFromCues} from '../timing/cuesJson';
import {AUDIO_SYNC_SAMPLE, AUDIO_SYNC_SAMPLE_SECONDS} from './audioSyncSample';

const FPS = 60;
const GRID = beatGridFromCues(AUDIO_SYNC_SAMPLE);
const WORDS = wordsFromCues(AUDIO_SYNC_SAMPLE);

/** Event sounds snapped to the beat grid (within 60 ms) plus a quiet generated click on every beat (the click track). Built once so CueTrack can memoise it. */
const CUES: Cue[] = (() => {
  const events = eventCues(AUDIO_SYNC_SAMPLE.events.map((e) => ({id: e.id, t: e.t, kind: e.kind})), {fps: FPS, snap: {grid: GRID, maxShift: 0.06}}).cues;
  return [...events, ...GRID.map((b) => cue('tick', b, {gain: 0.25}))].sort((a, b) => a.at - b.at);
})();

/** Pure view: every visual is a function of `frame`; the hit times are the sample's event times snapped like the sounds. */
export const AudioSyncView: React.FC<{frame: number; canvas: Canvas; withAudio?: boolean}> = ({frame, canvas, withAudio = true}) => {
  const theme = createTheme({canvas});
  const u = unit(theme);
  const t = frame / canvas.fps;
  const safe = safeRect(theme, 'title');
  const portrait = canvas.height > canvas.width;
  const text = safeText(theme, 'primary', 'canvas');

  const lastBeat = [...GRID].reverse().find((b) => b <= t) ?? 0;
  const pulse = Math.exp(-(t - lastBeat) * 7);
  const beatIndex = GRID.filter((b) => b <= t).length - 1;
  const line = [...AUDIO_SYNC_SAMPLE.lines].reverse().find((l) => l.start <= t + 0.2) ?? AUDIO_SYNC_SAMPLE.lines[0];
  const lineWords = WORDS.filter((w) => w.start >= line.start - 1e-6 && w.end <= line.end + 1e-6);
  const sceneNo = AUDIO_SYNC_SAMPLE.lines.indexOf(line) + 1;
  const hits = AUDIO_SYNC_SAMPLE.events.filter((e) => e.kind === 'land').map((e) => snapToBeat(e.t, GRID, {maxShift: 0.06}));
  const sinceHit = Math.min(...hits.filter((h) => h <= t).map((h) => t - h), 9);
  const ring = sinceHit < 0.5 ? sinceHit / 0.5 : 1;
  const dot = 34 * u;

  return (
    <ThemeProvider theme={theme}>
      <Atmosphere frame={frame} preset="midnight-aurora" theme={theme}>
        <div style={{position: 'absolute', left: safe.left, top: safe.top, width: safe.width, height: safe.height, display: 'flex', flexDirection: 'column', justifyContent: 'space-between'}}>
          <div style={{...textStyle(theme, 'caption', {weight: 'bold'}), fontSize: 30 * u, color: text, textTransform: 'uppercase'}}>
            Scene {sceneNo} · {AUDIO_SYNC_SAMPLE.beats?.bpm} bpm · t {t.toFixed(2)} s
          </div>
          <div style={{position: 'relative', display: 'flex', flexWrap: 'wrap', gap: space(theme, portrait ? 3 : 4), alignItems: 'center', justifyContent: 'center'}}>
            <div style={{position: 'absolute', left: '50%', top: '50%', width: 520 * u, height: 520 * u, marginLeft: -260 * u, marginTop: -260 * u, borderRadius: '50%', border: `${4 * u}px solid ${theme.colors.tint.a}`, opacity: sinceHit < 0.5 ? 1 - ring : 0, transform: `scale(${0.4 + ring * 0.9})`}} />
            {lineWords.map((w, i) => {
              const on = t >= w.start;
              const active = t >= w.start && t < w.end;
              return (
                <div key={i} style={{...textStyle(theme, 'title'), fontSize: (portrait ? 84 : 108) * u, color: text, transform: `scale(${active ? 1.08 : 1})`, boxShadow: on ? `inset 0 -${8 * u}px 0 ${theme.colors.tint.a}` : 'none'}}>
                  {w.text}
                </div>
              );
            })}
          </div>
          <div>
            <div style={{display: 'flex', gap: 12 * u, justifyContent: 'center', marginBottom: space(theme, 4)}}>
              {GRID.map((b, i) => (
                <div key={b} style={{width: dot, height: dot, borderRadius: '50%', background: theme.colors.tint.b, opacity: i === beatIndex ? 1 : 0.35, transform: `scale(${i === beatIndex ? 1 + 0.25 * pulse : 1})`}} />
              ))}
            </div>
            <div style={{height: 10 * u, borderRadius: 5 * u, background: 'rgba(255,255,255,0.18)'}}>
              <div style={{width: `${Math.min(1, t / AUDIO_SYNC_SAMPLE_SECONDS) * 100}%`, height: '100%', borderRadius: 5 * u, background: theme.colors.tint.a}} />
            </div>
          </div>
        </div>
        {withAudio ? <CueTrack cues={CUES} fps={canvas.fps} seed={1} /> : null}
      </Atmosphere>
    </ThemeProvider>
  );
};

const Demo: React.FC<{canvas: Canvas}> = ({canvas}) => <AudioSyncView frame={useCurrentFrame()} canvas={canvas} />;

/** Registers Kit-AudioSync-Demo (landscape) and Kit-AudioSync-Demo-Vertical, 8 s at 60 fps. */
export const KitAudioSyncCompositions: React.FC = () => (
  <>
    {([['Kit-AudioSync-Demo', CANVAS.landscape60], ['Kit-AudioSync-Demo-Vertical', CANVAS.vertical60]] as const).map(([id, c]) => (
      <Composition key={id} id={id} component={Demo} durationInFrames={Math.round(AUDIO_SYNC_SAMPLE_SECONDS * FPS)} width={c.width} height={c.height} fps={FPS} defaultProps={{canvas: c}} />
    ))}
  </>
);
