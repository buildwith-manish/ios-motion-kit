import type {NameRegistry} from './types';
import {CHART_SKINS} from '../../charts/skins';

/** Valid names this part adds. Fill only the kinds you own (look, skin, layout, sceneType, transition, camera, textStyle); the aggregate is in ./index.ts. */
export const SKINS_REGISTRY: NameRegistry = {skin: CHART_SKINS};
