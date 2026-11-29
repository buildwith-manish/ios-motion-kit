import {TEXT_STYLE_NAMES} from '../../type/names';
import type {NameRegistry} from './types';

/** Valid names this part adds. Fill only the kinds you own (look, skin, layout, sceneType, transition, camera, textStyle); the aggregate is in ./index.ts. */
export const TYPE_REGISTRY: NameRegistry = {
  textStyle: TEXT_STYLE_NAMES,
};
