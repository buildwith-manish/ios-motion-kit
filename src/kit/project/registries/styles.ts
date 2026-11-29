import {STYLE_PACK_NAMES} from '../../styles/packs';
import {EPISODE_LOOKS} from '../types';
import type {NameRegistry} from './types';

/** Valid `look` names: the four original looks plus every style pack (`{extends, overrides}` is validated separately). */
export const STYLES_REGISTRY: NameRegistry = {look: [...EPISODE_LOOKS, ...STYLE_PACK_NAMES]};
