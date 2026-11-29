import type {NameRegistry} from './types';
import {TRANSITION_KINDS} from '../../transitions/types';
import {CAMERA_MOVES} from '../../camera/moves';

/** Valid names this part adds. Fill only the kinds you own (look, skin, layout, sceneType, transition, camera, textStyle); the aggregate is in ./index.ts. */
export const MOTION_REGISTRY: NameRegistry = {transition: TRANSITION_KINDS, camera: CAMERA_MOVES};
