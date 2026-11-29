import type {NameRegistry} from './types';
import {LAYOUT_NAMES} from '../../layouts/types';

/** Valid names this part adds. Fill only the kinds you own (look, skin, layout, sceneType, transition, camera, textStyle); the aggregate is in ./index.ts. */
export const LAYOUTS_REGISTRY: NameRegistry = {layout: LAYOUT_NAMES};
