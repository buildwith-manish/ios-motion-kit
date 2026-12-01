/**
 * Loads the end card's two self-hosted Fontshare faces (Satoshi, Clash Display) from
 * public/kit/shorts/fonts/. Ported from PayRanked-video3 (branch video-2-shorts,
 * src/fontshare/load-fonts.ts), minus the Google fonts (@remotion/google-fonts is not a kit
 * dependency; Plus Jakarta Sans only sits further down the body stack).
 *
 * Fetch the woff2 files first (see the pack README). If they are missing this only warns and the
 * browser falls back down each font stack, so a render still finishes.
 */
import {continueRender, delayRender, staticFile} from 'remotion';

const fontFaceCSS = `
@font-face {
  font-family: "Satoshi";
  src: url("${staticFile('kit/shorts/fonts/Satoshi-Variable.woff2')}") format("woff2-variations");
  font-weight: 300 900;
  font-display: swap;
  font-style: normal;
}
@font-face {
  font-family: "Clash Display";
  src: url("${staticFile('kit/shorts/fonts/ClashDisplay-Variable.woff2')}") format("woff2-variations");
  font-weight: 200 700;
  font-display: swap;
  font-style: normal;
}
`;

let started = false;

/** Injects the two @font-face rules and holds the frame until the faces are loaded. Call once, at the root. */
export const loadShortsFonts = () => {
  if (started || typeof document === 'undefined') return;
  started = true;
  const style = document.createElement('style');
  style.textContent = fontFaceCSS;
  document.head.appendChild(style);
  // font-display: swap lets a frame render in the fallback face before the real one arrives, which shows up as
  // a flash of different letter shapes (and different widths, so text jumps). Hold every frame until the faces
  // used on screen are loaded. A failure only warns, so an offline render still finishes with the fallbacks
  // instead of hanging.
  const handle = delayRender('Loading Shorts end-card fonts');
  Promise.all([
    document.fonts.load('700 48px "Clash Display"'),
    document.fonts.load('600 32px "Satoshi"'),
    document.fonts.load('700 32px "Satoshi"'),
    document.fonts.load('500 32px "Satoshi"'),
  ])
    .catch((e) => console.warn('Shorts end-card fonts did not load, using fallbacks:', e))
    .finally(() => continueRender(handle));
};
