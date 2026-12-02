import React from 'react';
import {AbsoluteFill, Composition, useCurrentFrame} from 'remotion';
import {Atmosphere} from '../background';
import {featureById, fitAlbers, mapStyle, MapCanvas, RegionLayer, useBakedTopo} from '../map';
import {ChartHeadlineScene} from '../scenes/chartTemplates';
import type {ChartHeadlineSceneData} from '../scenes/types';
import {CANVAS, createTheme, ThemeProvider} from '../tokens';
import type {Canvas} from '../tokens';
import {ChapterCard, type ChapterItem} from './ChapterCard';

/** Made-up chapter names (no real project). The strip shows every title; the card shows the current one with its sub line. */
const NAMES = ['Setting the scene', 'The data', 'First pass', 'Under the hood', 'The twist', 'Stress test', 'What changed', 'The takeaway'];
const SUBS = ['What we set out to find', 'Where the numbers come from', 'The obvious reading', 'How the pieces fit', 'Now change one input', 'Push it until it breaks', 'Before and after, side by side', 'What to remember'];
const chaptersOf = (n: number): ChapterItem[] => NAMES.slice(0, n).map((title, i) => ({title, sub: SUBS[i]}));

/** Worst case for text: titles of about 60 characters and sub lines of about 100 characters on every chapter. */
const LONG_TITLES = [
  'Why the first number you see is almost never the whole story',
  'Where every one of these figures really comes from, in detail',
  'The simple reading that most people stop at, and why it fails',
  'How the pieces fit together once you look under the surface',
  'What happens to the result when one single input is changed',
  'Pushing the whole model until it finally starts to break down',
  'Before and after: the full difference, measured side by side',
  'The short list of things worth remembering from all of this',
];
const LONG_SUB = 'A longer sentence that says what the viewer is about to see in this chapter, like a real script.';
const longChapters: ChapterItem[] = LONG_TITLES.map((title) => ({title, sub: LONG_SUB}));

export type ChapterCardBackground = 'plain' | 'map' | 'chart';

export interface ChapterCardCase {
  /** Composition id suffix: Kit-ChapterCard-<key>-<Landscape|Vertical>. */
  key: string;
  chapters: readonly ChapterItem[];
  current: number;
  background: ChapterCardBackground;
}

export const CHAPTER_CARD_CASES: readonly ChapterCardCase[] = [
  {key: 'A-3', chapters: chaptersOf(3), current: 2, background: 'plain'},
  {key: 'B-5', chapters: chaptersOf(5), current: 3, background: 'plain'},
  {key: 'C-8', chapters: chaptersOf(8), current: 5, background: 'plain'},
  {key: 'D-8Long', chapters: longChapters, current: 5, background: 'plain'},
  {key: 'E-Map', chapters: chaptersOf(5), current: 3, background: 'map'},
  {key: 'E-Chart', chapters: chaptersOf(5), current: 3, background: 'chart'},
  {key: 'F-First', chapters: chaptersOf(8), current: 1, background: 'plain'},
  {key: 'F-Last', chapters: chaptersOf(8), current: 8, background: 'plain'},
];

/** Card length in seconds, and the three review moments (entering, settled, leaving). */
export const CHAPTER_CARD_SECONDS = 2.5;
export const CHAPTER_CARD_MOMENTS = [0.2, 0.9, CHAPTER_CARD_SECONDS - 0.2] as const;

const CHART_SCENE: ChartHeadlineSceneData = {
  id: 'bg-chart',
  type: 'chartHeadline',
  duration: 8,
  title: 'Housing costs twice as much as food',
  subtitle: 'Monthly spending, sample household',
  chart: {kind: 'bar', format: 'usd', data: [{label: 'Housing', value: 1800}, {label: 'Food', value: 900}, {label: 'Transport', value: 640}, {label: 'Care', value: 520}, {label: 'Fun', value: 310}]},
  source: 'Source: Sample data',
};
/** The background scenes are held at a settled moment (5 s in) so only the card moves. */
const BACKGROUND_FRAME_SECONDS = 5;

const MapBackground: React.FC<{theme: ReturnType<typeof createTheme>}> = ({theme}) => {
  const {width, height} = theme.canvas;
  const states = useBakedTopo('states.json');
  const style = theme.name === 'midnight' ? 'night' : (theme.name as 'light' | 'mono');
  if (!states) return null;
  const projection = fitAlbers(featureById(states, '08'), width, height, Math.round(Math.min(width, height) * 0.07));
  return (
    <AbsoluteFill style={{background: mapStyle(style).water}}>
      <MapCanvas projection={projection} style={style}>
        <RegionLayer kind="county" idPrefix="08" />
        <RegionLayer kind="state" idPrefix="08" fill="none" weight={1.8} />
      </MapCanvas>
    </AbsoluteFill>
  );
};

const ChapterCardFrame: React.FC<{canvas: Canvas; caseKey: string}> = ({canvas, caseKey}) => {
  const frame = useCurrentFrame();
  const theme = createTheme({canvas});
  const c = CHAPTER_CARD_CASES.find((x) => x.key === caseKey);
  if (!c) throw new Error(`ChapterCardDemo: unknown case ${caseKey}`);
  const card = <ChapterCard frame={frame} start={0} theme={theme} chapters={c.chapters} current={c.current} />;
  return (
    <ThemeProvider theme={theme}>
      {c.background === 'plain' && <Atmosphere frame={frame} preset="deep-ocean">{card}</Atmosphere>}
      {c.background === 'map' && <><MapBackground theme={theme} />{card}</>}
      {c.background === 'chart' && (
        <AbsoluteFill style={{background: theme.colors.background.deep}}>
          <ChartHeadlineScene frame={BACKGROUND_FRAME_SECONDS * canvas.fps} start={0} theme={theme} scene={CHART_SCENE} />
          {card}
        </AbsoluteFill>
      )}
    </ThemeProvider>
  );
};

const SHAPES: readonly {name: string; canvas: Canvas}[] = [{name: 'Landscape', canvas: CANVAS.landscape30}, {name: 'Vertical', canvas: CANVAS.vertical30}];

/** Registers Kit-ChapterCard-<case>-<Landscape|Vertical> for every case in CHAPTER_CARD_CASES (2.5 s, 30 fps). */
export const KitChapterCardCompositions: React.FC = () => (
  <>
    {CHAPTER_CARD_CASES.flatMap((c) => SHAPES.map(({name, canvas}) => (
      <Composition key={`${c.key}-${name}`} id={`Kit-ChapterCard-${c.key}-${name}`} component={ChapterCardFrame} defaultProps={{canvas, caseKey: c.key}} durationInFrames={Math.round(CHAPTER_CARD_SECONDS * canvas.fps)} width={canvas.width} height={canvas.height} fps={canvas.fps} />
    )))}
  </>
);
