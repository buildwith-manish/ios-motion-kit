import React from 'react';
import {registerRoot} from 'remotion';
import {withKitFonts} from '../tokens/FontGate';
import {KitHostCompositions} from './HostDemo';
import {KitHostCompareCompositions} from './HostCompareDemo';

registerRoot(withKitFonts(() => (
  <>
    <KitHostCompositions />
    <KitHostCompareCompositions />
  </>
)));
