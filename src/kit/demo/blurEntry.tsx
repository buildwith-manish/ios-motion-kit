import {registerRoot} from 'remotion';
import {withKitFonts} from '../tokens/FontGate';
import {KitMotionBlurCompositions} from './MotionBlurDemo';

registerRoot(withKitFonts(KitMotionBlurCompositions));
