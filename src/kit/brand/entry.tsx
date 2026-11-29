/** Entry for Kit-Thumb-Demo (dark) and Kit-Thumb-Demo-Light: 1280x720 one-frame stills from sample.thumb.json or --props. */
import React from 'react';
import {AbsoluteFill, Composition, registerRoot} from 'remotion';
import {withKitFonts} from '../tokens/FontGate';
import {ThemeProvider} from '../tokens';
import {assertChannelPack, channelTheme, type ChannelMode, type ChannelPack} from './channelPack';
import {Thumbnail, THUMB_CANVAS} from './Thumbnail';
import sample from './sample.thumb.json';

interface Props {channelPack: ChannelPack; thumbnail: {number: string; label: string; rank: number; mode?: ChannelMode}; mode?: ChannelMode}

const Thumb: React.FC<Props> = ({channelPack, thumbnail, mode}) => {
  const pack = assertChannelPack(channelPack);
  const theme = channelTheme(pack, mode ?? thumbnail.mode ?? 'dark', {...THUMB_CANVAS});
  return (
    <ThemeProvider theme={theme}>
      <AbsoluteFill><Thumbnail theme={theme} pack={pack} number={thumbnail.number} label={thumbnail.label} rank={thumbnail.rank} /></AbsoluteFill>
    </ThemeProvider>
  );
};

registerRoot(withKitFonts(() => (
  <>
    <Composition id="Kit-Thumb-Demo" component={Thumb} durationInFrames={1} {...THUMB_CANVAS} defaultProps={{...(sample as unknown as Props), mode: 'dark' as ChannelMode}} />
    <Composition id="Kit-Thumb-Demo-Light" component={Thumb} durationInFrames={1} {...THUMB_CANVAS} defaultProps={{...(sample as unknown as Props), mode: 'light' as ChannelMode}} />
  </>
)));
