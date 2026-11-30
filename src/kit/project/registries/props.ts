import {OBJECT_NAMES, PLATE_NAMES} from '../../photos/registry';
import type {NameRegistry} from './types';

/** Valid names this part adds. Fill only the kinds you own (look, skin, layout, sceneType, transition, camera, textStyle, plate, object); the aggregate is in ./index.ts. */
export const PROPS_REGISTRY: NameRegistry = {plate: PLATE_NAMES, object: OBJECT_NAMES};
