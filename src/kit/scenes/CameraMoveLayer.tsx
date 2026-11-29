import React from 'react';
import {Atmosphere} from '../background';
import {CameraRig, DepthLayer, DepthLayers, cameraMovePlan, rackFocusBlur, type CameraMoveName, type CameraTier} from '../camera';
import type {AtmospherePreset} from '../background';
import type {Theme} from '../tokens';

/** Depth of the content (near) and atmosphere (far) planes; the same values the 'full' depth level uses. */
const NEAR = 0.7;
const FAR = 0.1;

export interface CameraMoveLayerProps {
  frame: number;
  theme: Theme;
  move: CameraMoveName;
  tier: CameraTier;
  /** Scene interval in absolute seconds. */
  start: number;
  end: number;
  atmosphere?: AtmospherePreset | false;
  children: React.ReactNode;
}

const blurStyle = (px: number): React.CSSProperties | undefined => (px > 0.05 ? {filter: `blur(${px}px)`} : undefined);

/**
 * One scene drawn through a named camera move: the existing {@link CameraRig} (keyframes from {@link cameraMovePlan}) with
 * the atmosphere on the far plane and the scene content on the near plane. A pure function of `frame`. At most one
 * effect is active (`data-kit-effect`): parallax for parallaxDrift, blur for rackFocus, none for slowPush.
 * @example <CameraMoveLayer frame={frame} theme={theme} move="slowPush" tier="normal" start={0} end={4}>{scene}</CameraMoveLayer>
 */
export const CameraMoveLayer: React.FC<CameraMoveLayerProps> = ({frame, theme, move, tier, start, end, atmosphere, children}) => {
  const plan = cameraMovePlan(move, start, end, theme.canvas.width, tier);
  const seconds = frame / theme.canvas.fps - start;
  const blur = rackFocusBlur(seconds, plan.maxBlur, plan.response);
  const effect = plan.parallax ? 'parallax' : plan.maxBlur > 0 ? 'blur' : undefined;
  return (
    <div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: theme.colors.background.deep}} {...(effect ? {'data-kit-effect': effect} : {})}>
      <CameraRig frame={frame} theme={theme} keyframes={plan.keyframes}>
        {(cam) => (
          <DepthLayers frame={frame} theme={theme} camera={plan.parallax ? cam.state : undefined}>
            {atmosphere ? <DepthLayer depth={FAR} style={blurStyle(blur.far)}><Atmosphere frame={frame} preset={atmosphere} quiet theme={theme} /></DepthLayer> : <DepthLayer depth={FAR} />}
            <DepthLayer depth={NEAR} style={blurStyle(blur.near)}>{children}</DepthLayer>
          </DepthLayers>
        )}
      </CameraRig>
    </div>
  );
};
