/** Entry for Kit-Thumb-Demo (dark) and Kit-Thumb-Demo-Light: 1280x720 one-frame stills from sample.thumb.json or --props. */
import React from 'react';
import {AbsoluteFill, Composition, registerRoot} from 'remotion';
import {withKitFonts} from '../tokens/FontGate';
import {ThemeProvider} from '../tokens';
import {assertChannelPack, channelTheme, type ChannelMode, type ChannelPack} from './channelPack';
import {Thumbnail, THUMB_CANVAS} from './Thumbnail';
import sample from './sample.thumb.json';
import {ThumbLab} from './ThumbLab';
import type {ThumbSpec} from './thumbLab';
import lab from './sample.thumblab.json';

type Props = {channelPack: ChannelPack; thumbnail: {number: string; label: string; rank: number; mode?: ChannelMode}; mode?: ChannelMode};

const Thumb: React.FC<Props> = ({channelPack, thumbnail, mode}) => {
  const pack = assertChannelPack(channelPack);
  const theme = channelTheme(pack, mode ?? thumbnail.mode ?? 'dark', {...THUMB_CANVAS});
  return (
    <ThemeProvider theme={theme}>
      <AbsoluteFill><Thumbnail theme={theme} pack={pack} number={thumbnail.number} label={thumbnail.label} rank={thumbnail.rank} /></AbsoluteFill>
    </ThemeProvider>
  );
};

type LabProps = {channelPack: ChannelPack; thumb: ThumbSpec; mode?: ChannelMode};
const Lab: React.FC<LabProps> = ({channelPack, thumb, mode}) => {
  const pack = assertChannelPack(channelPack);
  const theme = channelTheme(pack, mode ?? 'dark', {...THUMB_CANVAS});
  return <ThemeProvider theme={theme}><AbsoluteFill><ThumbLab theme={theme} pack={pack} spec={thumb} /></AbsoluteFill></ThemeProvider>;
};

registerRoot(withKitFonts(() => (
  <>
    <Composition id="Kit-Thumb-Demo" component={Thumb} durationInFrames={30} {...THUMB_CANVAS} defaultProps={{...(sample as unknown as Props), mode: 'dark' as ChannelMode}} />
    <Composition id="Kit-Thumb-Demo-Light" component={Thumb} durationInFrames={30} {...THUMB_CANVAS} defaultProps={{...(sample as unknown as Props), mode: 'light' as ChannelMode}} />
    <Composition id="Kit-ThumbLab" component={Lab} durationInFrames={30} {...THUMB_CANVAS} defaultProps={{channelPack: lab.channelPack as unknown as ChannelPack, thumb: lab.thumbs[0] as unknown as ThumbSpec, mode: 'dark' as ChannelMode}} />
  </>
)));
