import {rgba} from './color';
import type {ElevationKey, ElevationSpec, GlassTierName, ShadowSpec} from './types';

interface ElevationShape {
  /** [y, blur, alphaMul] layers, tightest first; empty = flat. */
  layers: Array<[number, number, number]>;
  glassTier: GlassTierName;
}

const SHAPES: Record<ElevationKey, ElevationShape> = {
  e0: {layers: [], glassTier: 'chip'},
  e1: {layers: [[1, 3, 0.16]], glassTier: 'chip'},
  e2: {layers: [[2, 8, 0.22], [8, 24, 0.16]], glassTier: 'card'},
  e3: {layers: [[4, 14, 0.26], [16, 40, 0.2]], glassTier: 'pill'},
  e4: {layers: [[8, 24, 0.32], [28, 64, 0.26]], glassTier: 'sheet'},
};

/**
 * Builds the e0..e4 elevation scale from one ink colour, so a reskin only changes one value.
 * @example const elevation = buildElevation('#000000', 1);
 */
export const buildElevation = (ink: string, inkGain = 1): Record<ElevationKey, ElevationSpec> => {
  const out = {} as Record<ElevationKey, ElevationSpec>;
  (Object.keys(SHAPES) as ElevationKey[]).forEach((key) => {
    const shape = SHAPES[key];
    out[key] = {
      shadows: shape.layers.map(([y, blur, alpha]): ShadowSpec => ({x: 0, y, blur, spread: 0, color: rgba(ink, alpha * inkGain)})),
      glassTier: shape.glassTier,
    };
  });
  return out;
};
