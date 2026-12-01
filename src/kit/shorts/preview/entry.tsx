/**
 * Preview entry for the three Short end cards (YouTube, Facebook, Instagram).
 * Used by .github/workflows/render-endcards.yml; Root.tsx is not touched.
 *   npx remotion studio src/kit/shorts/preview/entry.tsx
 * Placeholder copy and images only (SVG data URIs, no files).
 */
import React from 'react';
import {AbsoluteFill, Composition, registerRoot, useCurrentFrame, useVideoConfig} from 'remotion';
import {withKitFonts} from '../../tokens/FontGate';
import {CANVAS} from '../../tokens';
import {midnight} from '../../tokens/themes';
import type {Theme} from '../../tokens';
import type {EndCardConfig} from '../config';
import {shortEndFrames} from '../timing';
import {YouTubeEndCard} from '../YouTubeEndCard';
import {FacebookEndCard} from '../FacebookEndCard';
import {InstagramEndCard} from '../InstagramEndCard';

const theme: Theme = midnight;
const canvas = CANVAS.vertical30;

const svgUri = (svg: string): string => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
const AVATAR = svgUri(
  `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="${theme.colors.accent}"/><circle cx="128" cy="104" r="48" fill="${theme.colors.background.deep}"/><rect x="48" y="168" width="160" height="96" rx="48" fill="${theme.colors.background.deep}"/></svg>`,
);
const THUMB = svgUri(
  `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${theme.colors.accent}"/><stop offset="1" stop-color="${theme.colors.background.deep}"/></linearGradient></defs><rect width="1280" height="720" fill="url(#g)"/></svg>`,
);

const config: EndCardConfig = {
  headline: ['Full', 'ranking', '+', {hero: '#1'}],
  channelHandle: '@placeholder',
  pageName: 'Placeholder Page',
  avatarSrc: AVATAR,
  thumbnailSrc: THUMB,
  longVideoTitle: 'The full placeholder video, start to finish, with every detail',
  durationLabel: '12:34',
  facebook: {pinnedLabel: 'Pinned', linkText: 'placeholder.example/full'},
  instagram: {
    handle: 'placeholder',
    name: 'Placeholder Name',
    bioLines: ['Placeholder bio line one', 'Placeholder bio line two', 'Full video on YouTube'],
    linkText: 'placeholder.example/links',
    linkRows: ['Latest video', 'Subscribe on YouTube'],
    pageTitle: 'Placeholder Name',
    tagline: 'Placeholder tagline for the channel',
    chip: 'Channel',
    subscribeLabel: 'Subscribe',
  },
};

const Scene: React.FC<{variant: 'youtube' | 'facebook' | 'instagram'}> = ({variant}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return (
    <AbsoluteFill style={{background: theme.colors.background.deep}}>
      {variant === 'youtube' && <YouTubeEndCard frame={frame} fps={fps} theme={theme} config={config} />}
      {variant === 'facebook' && <FacebookEndCard frame={frame} fps={fps} theme={theme} config={config} />}
      {variant === 'instagram' && <InstagramEndCard frame={frame} fps={fps} theme={theme} config={config} />}
    </AbsoluteFill>
  );
};

const VARIANTS = ['youtube', 'facebook', 'instagram'] as const;

registerRoot(withKitFonts(() => (
  <>
    {VARIANTS.map((v) => (
      <Composition
        key={v}
        id={`EndCard-${v}`}
        durationInFrames={shortEndFrames(canvas.fps)}
        width={canvas.width}
        height={canvas.height}
        fps={canvas.fps}
        defaultProps={{}}
        component={() => <Scene variant={v} />}
      />
    ))}
  </>
)));
