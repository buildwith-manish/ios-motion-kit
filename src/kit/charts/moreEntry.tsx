/** Own entry for the extra chart kinds: npx remotion studio src/kit/charts/moreEntry.tsx (Kit-ChartMore-Demo[-Vertical]). */
import React from 'react';
import {registerRoot} from 'remotion';
import {withKitFonts} from '../tokens/FontGate';
import {KitChartMoreCompositions} from '../scenes/ChartMoreDemo';

registerRoot(withKitFonts(() => <KitChartMoreCompositions />));
