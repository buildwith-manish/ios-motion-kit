import React from 'react';
import {withKitFonts} from './kit/tokens/FontGate';
import {KitAllCompositions} from './kit/demo/AllCompositions';
import {KitHostCompositions} from './kit/host/HostDemo';
import {KitHostCompareCompositions} from './kit/host/HostCompareDemo';
import {KitRevealStackCompositions} from './kit/reveal/RevealStackDemo';

/** Kit root: every demo composition group (see src/kit/demo/AllCompositions.tsx), with the kit fonts loaded. */
export const Root: React.FC = withKitFonts(() => (
  <>
    <KitAllCompositions />
    <KitHostCompositions />
    <KitHostCompareCompositions />
    <KitRevealStackCompositions />
  </>
));
