/** Every demo composition group in the kit, each registered once. Used by src/Root.tsx and src/kit/demo/entry.tsx. */
import React from 'react';
import {KitAtmosphereCompositions} from './AtmosphereDemo';
import {KitAudioCompositions} from './AudioDemo';
import {KitAudioSyncCompositions} from './AudioSyncDemo';
import {KitBandingCompositions} from './BandingDemo';
import {KitCameraCompositions} from './CameraDemo';
import {KitChartsCompositions} from './ChartsDemo';
import {KitDatavizCompositions} from './DatavizDemo';
import {KitFinishCompositions} from './FinishDemo';
import {KitFlyCompositions} from './FlyDemo';
import {KitFormatCompositions} from './FormatDemo';
import {KitLiquidCompositions} from './LiquidDemo';
import {KitMapCompositions} from './MapDemo';
import {KitMetroCompositions} from './MetroDemo';
import {KitMotionBlurCompositions} from './MotionBlurDemo';
import {KitNumberRollCompositions} from './NumberRollDemo';
import {KitQaCompositions} from './QaDemo';
import {KitRegion3DCompositions} from './Region3DDemo';
import {KitTextCompositions} from './TextDemo';
import {KitDemoCompositions} from './TokensDemo';
import {KitTransitionsCompositions} from './TransitionsDemo';
import {KitTypeCompositions} from './TypeDemo';
import {KitDeviceCompositions} from '../device/DeviceDemo';
import {KitIconsCompositions} from '../icons/IconsDemo';
import {KitIntroCompositions} from '../intro/IntroDemo';
import {KitMorphCompositions} from '../morph/MorphDemo';
import {KitPhotosCompositions} from '../photos/PhotosDemo';
import {KitProductionCompositions} from '../production/ProductionDemo';
import {KitEpisodeCompositions} from '../project/EpisodeDemo';
import {KitChartMoreCompositions} from '../scenes/ChartMoreDemo';
import {KitMapSceneCompositions} from '../scenes/MapScenesDemo';
import {KitSceneCompositions} from '../scenes/SceneDemo';
import {KitKineticCompositions} from '../text/KineticDemo';
import {KitTimingCompositions} from '../timing/TimingDemo';
import {KitTilesCompositions} from '../ui/TilesDemo';
import {KitUiCompositions} from '../ui/UiDemo';

export const KitAllCompositions: React.FC = () => (
  <>
    <KitAtmosphereCompositions />
    <KitAudioCompositions />
    <KitAudioSyncCompositions />
    <KitBandingCompositions />
    <KitCameraCompositions />
    <KitChartsCompositions />
    <KitDatavizCompositions />
    <KitFinishCompositions />
    <KitFlyCompositions />
    <KitFormatCompositions />
    <KitLiquidCompositions />
    <KitMapCompositions />
    <KitMetroCompositions />
    <KitMotionBlurCompositions />
    <KitNumberRollCompositions />
    <KitQaCompositions />
    <KitRegion3DCompositions />
    <KitTextCompositions />
    <KitDemoCompositions />
    <KitTransitionsCompositions />
    <KitTypeCompositions />
    <KitDeviceCompositions />
    <KitIconsCompositions />
    <KitIntroCompositions />
    <KitMorphCompositions />
    <KitPhotosCompositions />
    <KitProductionCompositions />
    <KitEpisodeCompositions />
    <KitChartMoreCompositions />
    <KitMapSceneCompositions />
    <KitSceneCompositions />
    <KitKineticCompositions />
    <KitTimingCompositions />
    <KitTilesCompositions />
    <KitUiCompositions />
  </>
);
