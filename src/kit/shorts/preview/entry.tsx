/**
 * Preview entry for the real Shorts end card's three variants (same set the video repo registers
 * for every Short). Used by .github/workflows/render-endcards.yml; Root.tsx is not touched.
 *   npx remotion studio src/kit/shorts/preview/entry.tsx
 *
 * Fetch the card's assets first (see the pack README): the avatar, the thumbnail, the link-page
 * poster, the nine SFX wavs and the two Fontshare faces all live under public/kit/shorts/.
 */
import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {FPS, toReal} from '../clock';
import {SHORT_CTA_FRAMES, ShortEndCard} from '../EndCard';
import {loadShortsFonts} from '../fonts';

const VARIANTS = [
  {id: 'EndCard-youtube', cta: 'youtube'},
  {id: 'EndCard-social', cta: 'social'}, // Facebook: the pinned-comment link demo
  {id: 'EndCard-instagram', cta: 'instagram'},
] as const;

loadShortsFonts();

registerRoot(() => (
  <>
    {VARIANTS.map(({id, cta}) => (
      <Composition
        key={id}
        id={id}
        component={ShortEndCard}
        defaultProps={{variant: cta}}
        durationInFrames={toReal(SHORT_CTA_FRAMES)}
        width={1080}
        height={1920}
        fps={FPS}
      />
    ))}
  </>
));
