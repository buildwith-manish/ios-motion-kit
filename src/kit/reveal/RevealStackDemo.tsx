import React from 'react';
import {Composition, useCurrentFrame} from 'remotion';
import {SegmentBar} from '../charts';
import {Glass} from '../glass';
import {NumberText} from '../text';
import {CANVAS, createTheme, radius, safeRect, space, textStyle, unit} from '../tokens';
import type {Canvas} from '../tokens/types';
import {RankCard} from './RankCard';
import {RevealStack} from './RevealStack';
import {revealStackCurrentIndex, type RevealStackOrientation} from './revealStack';

const REVEAL_TIMES = [1.2, 3.1, 5, 6.9, 8.8] as const;

const DEMO_ITEMS = [
  {id: 'alpha', rank: '#5', label: 'Alpha', value: 32},
  {id: 'bravo', rank: '#4', label: 'Bravo', value: 48},
  {id: 'charlie', rank: '#3', label: 'Charlie', value: 67},
  {id: 'delta', rank: '#2', label: 'Delta', value: 84},
  {id: 'echo', rank: '#1', label: 'Echo', value: 96},
] as const;

export const REVEAL_STACK_DURATION = 11.5;
export const REVEAL_STACK_COMPOSITION_IDS = ['Kit-RevealStack-Demo', 'Kit-RevealStack-Demo-Vertical'] as const;

const RevealStackDemoFrame: React.FC<{canvas: Canvas; vertical?: boolean}> = ({canvas, vertical = false}) => {
  const frame = useCurrentFrame();
  const theme = createTheme({canvas});
  const u = unit(theme);
  const safe = safeRect(theme, 'title');
  const time = frame / canvas.fps;
  const currentIndex = Math.max(0, revealStackCurrentIndex(REVEAL_TIMES, time));
  const orientation: RevealStackOrientation = vertical ? (time < REVEAL_STACK_DURATION / 2 ? 'topRail' : 'bottomRail') : 'stack';
  const width = Math.min(safe.width, 1120 * u);
  const height = Math.min(safe.height, 620 * u);
  const items = DEMO_ITEMS.map((item, index) => ({
    id: item.id,
    content: (
      <RankCard
        theme={theme}
        kitRole={index === currentIndex ? 'hero' : 'secondary'}
        rank={item.rank}
        monogram={{id: item.id, label: item.label.slice(0, 2), size: 'lg', borderTint: index % 2 === 0 ? 'a' : 'b'}}
        title={item.label}
        heroNumber={<NumberText frame={frame} start={REVEAL_TIMES[index]} theme={theme} to={item.value} format="int" role="number" fontSize={108 * u} />}
      >
        <SegmentBar
          frame={frame}
          start={REVEAL_TIMES[index]}
          theme={theme}
          width={width * 0.78}
          total={100}
          hero="share"
          mini
          legend={false}
          heroLine={false}
          segments={[
            {id: 'share', label: 'Share', value: item.value},
            {id: 'rest', label: 'Rest', value: 100 - item.value},
          ]}
        />
      </RankCard>
    ),
    callout: (
      <Glass tier="chip" theme={theme} radius={radius(theme, 'pill')} style={{padding: `${space(theme, 2)}px ${space(theme, 4)}px`, whiteSpace: 'nowrap'}}>
        <span style={textStyle(theme, 'caption', {color: 'secondary', weight: 'bold'})}>Variation {index % 2 === 0 ? 'left' : 'right'}</span>
      </Glass>
    ),
  }));
  return (
    <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: space(theme, 6), boxSizing: 'border-box'}}>
      <RevealStack frame={frame} theme={theme} items={items} currentIndex={currentIndex} revealTimes={REVEAL_TIMES} width={width} height={height} orientation={orientation} variation="alternate" maxVisibleDepth={3} />
    </div>
  );
};

export const KitRevealStackCompositions: React.FC = () => (
  <>
    <Composition id={REVEAL_STACK_COMPOSITION_IDS[0]} component={RevealStackDemoFrame} defaultProps={{canvas: CANVAS.landscape30}} durationInFrames={Math.ceil(REVEAL_STACK_DURATION * CANVAS.landscape30.fps)} width={CANVAS.landscape30.width} height={CANVAS.landscape30.height} fps={CANVAS.landscape30.fps} />
    <Composition id={REVEAL_STACK_COMPOSITION_IDS[1]} component={RevealStackDemoFrame} defaultProps={{canvas: CANVAS.vertical30, vertical: true}} durationInFrames={Math.ceil(REVEAL_STACK_DURATION * CANVAS.vertical30.fps)} width={CANVAS.vertical30.width} height={CANVAS.vertical30.height} fps={CANVAS.vertical30.fps} />
  </>
);
