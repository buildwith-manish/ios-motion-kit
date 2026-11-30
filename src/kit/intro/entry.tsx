import React from 'react';
import {registerRoot} from 'remotion';
import {withKitFonts} from '../tokens/FontGate';
import {KitIntroCompositions} from './IntroDemo';

registerRoot(withKitFonts(() => <KitIntroCompositions />));
