import {registerRoot} from 'remotion';
import {withKitFonts} from '../tokens/FontGate';
import {KitKineticCompositions} from './KineticDemo';

registerRoot(withKitFonts(KitKineticCompositions));
