import type {FormatPresetName, FormatSpec} from '../text/format';
import type {MoreChart} from '../charts/more/moreTypes';
import type {AtmospherePreset} from '../background';
import type {ShortfallBarsData, TickerStep, Tone} from '../dataviz';
import type {FinishLevel} from '../finish';
import type {ChannelPack} from '../brand/channelPack';
import type {IntroVariant} from '../intro/pure';
import type {TransitionKind, MotionBlurOption, MotionTier, Rect} from '../transitions';
import type {CameraMoveName} from '../camera/moves';
import type {LayoutName} from '../layouts/types';
import type {ChoroplethOrder} from '../map/choroplethTiming';
import type {DataManifest} from '../data/manifest';
import type {EmphasisFocus} from '../charts/emphasis';
import type {ObjectOptions, PhotoSource, PlateOptions} from '../photos/types';
import type {BakedCityId, HighlightRegionInput, MapLevel} from './regionData';
import type {IconName} from '../icons';
import type {RevealStackOptions} from '../reveal/revealStack';
import type {DotGridOrigin, DotGridReveal} from '../charts/dotGrid';
import type {AppScreenCapture, AppScreenField, AppScreenResult} from '../device/appScreen';

export type SceneMorphKind = 'rect' | 'numberToBar';

export interface SceneTransition {
  kind?: TransitionKind;
  duration?: number;
  response?: number;
  curve?: 'spring' | 'ease';
  motionBlur?: MotionBlurOption;
}

interface SceneBase {
  id: string;
  duration: number;
  /** Outgoing transition: a kind name (JSON `"transition": "cardFlip"`), an options object, or false for a cut. Default: the sequence's `transitionKind`, else the style pack's personality default, else blurDissolve. */
  transition?: SceneTransition | TransitionKind | false;
  /** Named camera move on top of the camera rig: slowPush, parallaxDrift, rackFocus (JSON `camera`). Default none. See src/kit/camera README. */
  cameraMove?: CameraMoveName;
  /** 'calm' reduces transition and camera movement for this scene. Default: the sequence's `motionTier`, else 'calm' for calm style packs, else 'normal'. */
  motionTier?: MotionTier;
  atmosphere?: AtmospherePreset | false;
  /** Layout variant (hook, takeaway, stat, comparison, ranking, neededVsEarned); default = the template's own. See src/kit/layouts. */
  layout?: LayoutName;
  /** Links this scene to an adjacent one with the same morph id (shared-element morph); see kit/morph. */
  morph?: {id: string; fromRect: Rect; toRect: Rect; kind?: SceneMorphKind};
  /** Topic plate behind the content (a name such as "housing", or options). The content is laid out in the other two thirds of the canvas. Default off. See src/kit/photos. */
  plate?: string | PlateOptions;
  /** Cutout object (a name such as "house", or options) floating in front of the plate column. Default off. Not for `device` scenes: their `object` (lockScreen / walletCard) keeps its meaning. */
  object?: string | ObjectOptions;
}

export interface HookSceneData extends SceneBase {
  type: 'hook';
  eyebrow?: string;
  title: string;
  body?: string;
  /** Optional haptic-style punch, in seconds from scene start. Default off. */
  impactAt?: number;
}

export interface StatSceneData extends SceneBase {
  type: 'stat';
  title?: string;
  label: string;
  value: number;
  from?: number;
  /** Preset name or spec (kit/text/format). */
  format?: FormatPresetName | FormatSpec;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  delta?: string;
  /** Opt-in choreography (staggered enter). Default off. */
  choreo?: boolean;
  /** Opt-in RevealStack presentation. Default off. With `from`, the prior value stacks behind the current one. */
  stack?: boolean;
  /** RevealStack depth, orientation and variation options. Only used when `stack` is true. */
  stackOptions?: RevealStackOptions;
  /** Optional haptic-style punch on the hero number, in seconds from scene start. Default off. */
  impactAt?: number;
}

/** Where a ranked item is: a US state (USPS code, FIPS or name; drawn as a locator on the US tile map) or a city (name, optional state; drawn as a pin chip). */
export type RankRegion = string | {city: string; state?: string};

/** Reveal rhythm of the countdown. All times are in seconds; `every`, `lead` and `heroPause` count beats. */
export type RankTimingPreset = 'steady' | 'quick' | 'dramatic';
export interface RankTimingSpec {
  /** Seconds per beat (0.25 to 2). Every reveal lands on a multiple of it, counted from the scene start. Default 0.5 (120 bpm). */
  beat?: number;
  /** Beats between two reveals (1 to 8). Default 3. */
  every?: number;
  /** Beats before the first reveal (whole number from 1 to 8, and at least 0.8 s). Default 2. */
  lead?: number;
  /** Extra beats of silence before #1 (0 to 8). Default 1. */
  heroPause?: number;
}

/** One item of the ranked countdown. `value` decides the rank; `icon` is a kit icon name. */
export interface RankCountdownItem {
  id: string;
  name: string;
  value: number;
  icon?: IconName;
  region?: RankRegion;
}

/**
 * The ranking scene has two forms. With `data` (timed Ticker steps) it is the original list and renders exactly as before.
 * With `items` it is the ranked countdown: the top `count` items revealed one at a time from last place up to #1.
 */
export interface RankingSceneData extends SceneBase {
  type: 'ranking';
  title: string;
  /** Original form: timed ranked lists for the Ticker. Omit when `items` is given. */
  data?: readonly TickerStep[];
  highlight?: string;
  /** Opt-in choreography (staggered enter). Default off. */
  choreo?: boolean;
  /** Countdown form: 3 to 10 items. Rank is decided by `value` (see `better`), not by the order given. */
  items?: readonly RankCountdownItem[];
  /** Countdown form: how many of the top items to reveal, 3 to 10 and at most `items.length`. Default: all of `items`. */
  count?: number;
  /** Countdown form: which end of `value` ranks first. Default 'higher'. */
  better?: 'higher' | 'lower';
  /** Countdown form: preset name or spec (kit/text/format) for the values. Default 'int'. */
  format?: FormatPresetName | FormatSpec;
  /** Countdown form: reveal rhythm, a preset name ('steady' default, 'quick', 'dramatic') or {beat, every, lead, heroPause}. Seconds in, beats counted. */
  timing?: RankTimingPreset | RankTimingSpec;
  /** Countdown form: draw a CountdownRail (count..1) in the top-right of the header band, lit in step with the reveals. Default off. The band is kept free either way, so a CountdownRail you place yourself at the default corner never overlaps the scene. */
  rail?: boolean;
  /** Countdown form: opt-in RevealStack presentation. Default off; the existing hero-plus-list rail form is unchanged. */
  stack?: boolean;
  /** RevealStack depth, orientation and variation options. Only used when `stack` is true. */
  stackOptions?: RevealStackOptions;
}

export interface ComparisonSceneData extends SceneBase {
  type: 'comparison';
  title: string;
  left: {label: string; value: number};
  right: {label: string; value: number};
  /** Preset name or spec (kit/text/format). */
  format?: FormatPresetName | FormatSpec;
  prefix?: string;
  suffix?: string;
  decimals?: number;
}

export interface WaterfallSceneData extends SceneBase {
  type: 'waterfall';
  title: string;
  startValue: {id: string; label: string; value: number};
  steps: readonly {id: string; label: string; delta: number}[];
  end?: {id?: string; label: string};
  format?: FormatPresetName | FormatSpec;
  highlight?: string;
  /** Opt-in choreography (title then chart). Default off. */
  choreo?: boolean;
  /** Draw this data as a money breakdown in the given style (see MoneyBreakdownSceneData). Omitted: the original look. */
  style?: MoneyStyle;
}

export interface LongRankingSceneData extends SceneBase {
  type: 'longRanking';
  title: string;
  rows: readonly {id: string; label: string; value: number}[];
  highlight?: string;
  format?: FormatPresetName | FormatSpec;
  choreo?: boolean;
}

export interface BreakdownSceneData extends SceneBase {
  type: 'breakdown';
  title: string;
  parts: readonly {id: string; label: string; value: number}[];
  labelMode?: 'percent' | 'value';
  format?: FormatPresetName | FormatSpec;
  highlight?: string;
  choreo?: boolean;
  /** Draw this data as a money breakdown in the given style. Omitted: the original percent bar. */
  style?: MoneyStyle;
}

/** One segment of a budgetBar: an amount of the total, or the hero's 'remainder' (total minus the other segments). */
export interface BudgetBarSegment {
  id: string;
  label: string;
  /** Amount in the units of `total`. The hero may use 'remainder' (it can be negative: the parts already exceed the total). */
  value: number | 'remainder';
  /** Colour tone override. Default: accent for the hero, neutral for the rest. */
  tone?: Tone;
}

/**
 * One bar for a total split into labelled segments, one of them the hero (usually what is left, drawn as 'remainder').
 * `breakdown` keeps its two data forms; this is a separate type because the hero, the minimum sliver, the magnifier and
 * the negative remainder change the scene, not just the data.
 */
export interface BudgetBarSceneData extends SceneBase {
  type: 'budgetBar';
  title: string;
  /** The whole budget. A finite number above 0. */
  total: number;
  /** 2 to 8 segments, unique ids. One 'remainder' or a `hero` id is optional. */
  segments: readonly BudgetBarSegment[];
  /** Id of the hero segment (accent, wide enough to read, the big number). Default: the segment using 'remainder'. */
  hero?: string;
  /** Preset name or spec (kit/text/format) for every figure. Default 'int'. */
  format?: FormatPresetName | FormatSpec;
  /** Minimum hero width in px, so a tiny remainder stays visible. Default: none (0). */
  minSliverPx?: number;
  /** Minimum hero width as a fraction of the bar (0..1). Default 0.04 when there is a hero, else none. The SegmentBar component default stays off. */
  minSliverFraction?: number;
  /** Callout pointing at a hero that needed the minimum sliver (only drawn when it is active). Default off. */
  magnifier?: boolean;
  /** Caption under the bar, e.g. "Monthly budget". Omitted: no caption line. */
  totalLabel?: string;
  /** Opt-in choreography: title, card, roll and bar enter one after another. Default off. */
  choreo?: boolean;
}

export type MoneyStyle = 'waterfall' | 'donut' | 'stacked';

export interface MoneyPart {
  id: string;
  label: string;
  /** 0 or more, in the units of `total` / `gross`. */
  amount: number;
  /** 'deduction' (default) is taken off the total; 'keep' is a named share of what is left (e.g. savings). */
  kind?: 'deduction' | 'keep';
}

/** Second form of the `breakdown` scene, recognised by `total` / `gross`: where money goes, and what is left. */
export type MoneyBreakdownSceneData = SceneBase & {
  type: 'breakdown';
  title: string;
  /** Give exactly one of `total` or `gross` (gross pay). */
  total?: number;
  gross?: number;
  /** 2 to 8 parts. */
  parts: readonly MoneyPart[];
  style: MoneyStyle;
  /** Part id that stays at full strength while the rest dim. */
  highlight?: string;
  /** Preset name or spec (kit/text/format). Default 'int'. */
  format?: FormatPresetName | FormatSpec;
  /** Default "Gross pay" with `gross`, else "Total". */
  totalLabel?: string;
  /** Default "What is left". */
  leftLabel?: string;
  /** Number in the donut's centre. Default 'total'. */
  centre?: 'total' | 'remainder';
};

export interface ValueChangeSceneData extends SceneBase {
  type: 'valueChange';
  title: string;
  label: string;
  from: number;
  to: number;
  format?: FormatPresetName | FormatSpec;
  /** Delta chip: 'percent' (default; 'absolute' is used when `from` is 0) or 'absolute'. */
  deltaMode?: 'percent' | 'absolute';
  /** Lower is better: a drop takes the positive colour. */
  invert?: boolean;
  /** Where the amount is adjusted, e.g. "Hubballi, Karnataka" or "these 5 states". Shown in the subtitle and on the pin chip. */
  place?: string;
  /** Why it changes, e.g. "after rent and income tax", "in 2026 dollars". Shown in the subtitle. */
  reason?: string;
  /** Replaces the subtitle built from `reason` and `place`. */
  subtitle?: string;
  /** Pin chip with the place name under the title. Default: on when `place` is set. */
  pin?: boolean;
  /** Framing line under the change chip. `{from}`, `{to}` and `{delta}` are replaced with the formatted numbers (`{delta}` is the size of the change, no sign). */
  worth?: string;
  /** 1-3 labelled steps that explain the change. `amount` is signed, in the same units as `from` / `to`; a negative amount is a loss. They need not add up to `to - from`. */
  adjustments?: readonly ValueChangeAdjustment[];
  choreo?: boolean;
  /** Optional haptic-style punch on the hero number, in seconds from scene start. Default off. */
  impactAt?: number;
}

export interface ValueChangeAdjustment {
  label: string;
  /** Signed change this step makes, in the units of `from` / `to`. */
  amount: number;
}

export interface VersusSide {
  label: string;
  /** The single-metric value. Required without `rows`; ignored when `rows` is given. */
  value?: number;
  lines?: readonly string[];
  /** Short code (1 to 3 letters, e.g. "TX" or "AUS") drawn as a trademark-free tile beside the name. */
  flag?: string;
  /** Place name drawn as a map-pin chip under the name, e.g. "Austin, Texas". */
  pin?: string;
}

/** One comparison row of a multi-row versus scene: a label with a number for each side. */
export interface VersusRow {
  id: string;
  label: string;
  a: number;
  b: number;
  /** Which side wins this row. Default: the scene's `better`, else 'higher'. */
  better?: 'higher' | 'lower';
  /** Preset name or spec for this row's numbers. Default: the scene's `format`, else 'int'. */
  format?: FormatPresetName | FormatSpec;
}

export interface VersusSceneData extends SceneBase {
  type: 'versus';
  title: string;
  a: VersusSide;
  b: VersusSide;
  /** 3 to 8 rows (rent, tax, take-home pay, ...). Omitted: the single-metric versus, which compares `a.value` with `b.value`. */
  rows?: readonly VersusRow[];
  /** Overall result of a rows scene: 'rows' (default) counts rows won ("A wins 5 of 7 rows"); 'total' compares the sums and needs every row to share one format and direction. */
  overall?: 'rows' | 'total';
  /** Template for the overall line when there is a winner. `{winner}`, `{wins}` (rows the winner won), `{rows}`, `{margin}` (total mode). Default: "{winner} wins {wins} of {rows} rows", or in total mode "{winner} wins by {margin}". */
  overallText?: string;
  /** Which side wins a single metric, and the default for rows that set no `better`. Default 'higher'. */
  better?: 'higher' | 'lower';
  format?: FormatPresetName | FormatSpec;
  /** Single metric: text before the margin. Default 'wins by'; the winner's label is put first. */
  winsBy?: string;
  tieText?: string;
  choreo?: boolean;
}

export interface RankChangeSceneData extends SceneBase {
  type: 'rankChange';
  title: string;
  stages: readonly string[];
  items: readonly {id: string; label: string; ranks: readonly number[]}[];
  highlight?: string;
  choreo?: boolean;
}

export interface StepChartSceneData extends SceneBase {
  type: 'stepChart';
  title: string;
  tiers: readonly {from: number; value: number}[];
  xMax: number;
  xFormat?: FormatPresetName | FormatSpec;
  format?: FormatPresetName | FormatSpec;
  choreo?: boolean;
}

export interface RecapSceneData extends SceneBase {
  type: 'recap';
  title: string;
  /** In rank order. */
  rows: readonly {id: string; label: string; value: number}[];
  /** Rows shown. Default and maximum 8. */
  top?: number;
  /** Rank printed beside the first row. Default 1 (use 6 when the rows start at rank 6). */
  startRank?: number;
  format?: FormatPresetName | FormatSpec;
  choreo?: boolean;
}

export interface MethodSceneData extends SceneBase {
  type: 'method';
  title: string;
  bullets: readonly string[];
  source?: string;
  /** Printed as given, e.g. "As of March 2026". */
  asOf?: string;
}

export interface NeededVsEarnedSceneData extends SceneBase {
  type: 'neededVsEarned';
  title: string;
  data: ShortfallBarsData;
}

export interface TakeawaySceneData extends SceneBase {
  type: 'takeaway';
  title: string;
  body?: string;
  eyebrow?: string;
}

export interface EndCardSceneData extends SceneBase {
  type: 'endCard';
  title: string;
  subtitle?: string;
  actionLabel?: string;
  /** Adds a tap demo under the card: 'youtube' related-video tap, 'facebook' pinned-comment tap, 'instagram' bio-link tap. */
  platform?: 'youtube' | 'facebook' | 'instagram';
  /** Title shown on the opened video card (platform demos). */
  videoTitle?: string;
  /** Channel / page / profile handle (platform demos). */
  handle?: string;
  /** Pinned-comment link (facebook) or bio link text (instagram). */
  linkText?: string;
  /** Instagram bio lines (up to 4). */
  bioLines?: readonly string[];
}

/** A roadmap chapter card. `chapters` lists every chapter (the strip); `current` is the 1-based one this scene shows. */
export interface ChapterSceneData extends SceneBase {
  type: 'chapter';
  chapters: readonly {title: string; sub?: string}[];
  current: number;
  kicker?: string;
}

export interface DisclaimerSceneData extends SceneBase {
  type: 'disclaimer';
  text: string;
  title?: string;
}

export interface MapHeroSceneData extends SceneBase {
  type: 'mapHero';
  title: string;
  subtitle?: string;
  origin?: string;
  destination?: string;
}

/** A callout anchored to a region (state / county / CBSA / ZIP id in any accepted form). Shows the label and the region's value. */
export interface RegionCalloutData {
  region: string;
  /** Default: the region's name from the baked layer. */
  label?: string;
}

export interface ChoroplethSceneData extends SceneBase {
  type: 'choropleth';
  title: string;
  subtitle?: string;
  /** Default 'states'. */
  level?: MapLevel;
  /** counties: a state (FIPS, USPS or name) to zoom to; zcta: the CBSA code of a baked zcta-metro file (required). */
  scope?: string;
  /** {regionId: value}; null marks a missing value (hatched). State keys may be FIPS, USPS code or name. */
  data: Record<string, number | null>;
  scale?: 'sequential' | 'diverging';
  /** sequential [min, max]; diverging [min, mid, max]. Default: from the data. */
  domain?: number[];
  /** Preset name or spec (kit/text/format) for the legend and callouts. Default 'int'. */
  format?: FormatPresetName | FormatSpec;
  legendTitle?: string;
  /** Credit line under the map. Omitted: none is drawn. */
  source?: string;
  callouts?: readonly RegionCalloutData[];
  /** Fill-in timing in seconds from the scene start. */
  reveal?: {start?: number; spread?: number; order?: ChoroplethOrder};
  /** Slow push-in: the map scales from 1 to `to` over the scene (default 1.04; 1 turns it off). */
  camera?: {to?: number};
}

export interface TileGridSceneData extends SceneBase {
  type: 'tileGrid';
  title: string;
  subtitle?: string;
  /** {state: value}; keys may be FIPS, USPS code or name (DC included); null marks a missing value (hatched). */
  data: Record<string, number | null>;
  scale?: 'sequential' | 'diverging';
  domain?: number[];
  format?: FormatPresetName | FormatSpec;
  legendTitle?: string;
  source?: string;
  /** Print the value on each tile when tiles are large enough. Default true. */
  values?: boolean;
  /** Fill-in timing in seconds from the scene start. */
  reveal?: {start?: number; spread?: number; order?: ChoroplethOrder};
}

export interface StateMapSceneData extends SceneBase {
  type: 'stateMap';
  title: string;
  subtitle?: string;
  /** {state: value}; keys may be FIPS, USPS code or name (DC included); null marks a missing value (hatched). Topic-agnostic: units come from `format`. */
  data: Record<string, number | null>;
  scale?: 'sequential' | 'diverging';
  domain?: number[];
  /** Preset name or spec (kit/text/format) for the legend. Default 'int'. */
  format?: FormatPresetName | FormatSpec;
  legendTitle?: string;
  source?: string;
  /** States that scale up and brighten while the rest dim (FIPS, USPS code or name). */
  highlight?: readonly string[];
  /** Second (from the scene start) the highlight eases in. Default: after the reveal. */
  highlightAt?: number;
  /** Print the value on each tile when tiles are tall enough. Default false. */
  values?: boolean;
  /** Tile reveal: 'value' lowest first (default), 'rank' highest first, 'grid' reading order. Seconds from the scene start. */
  reveal?: {start?: number; spread?: number; order?: 'value' | 'rank' | 'grid'};
  /** Opt-in: heading, legend and source line enter with enterStack. Default off. */
  choreo?: boolean;
}

export interface DotGridSceneData extends SceneBase {
  type: 'dotGrid';
  title: string;
  rows?: number;
  cols?: number;
  lit?: number;
  litIndices?: readonly number[];
  reveal?: DotGridReveal;
  origin?: DotGridOrigin;
  seed?: number;
  hollow?: readonly number[];
  questionIndices?: readonly number[];
  label?: string;
  format?: FormatPresetName | FormatSpec;
}

export interface RegionHighlightSceneData extends SceneBase {
  type: 'regionHighlight';
  title: string;
  subtitle?: string;
  /** Default 'states'. */
  level?: Exclude<MapLevel, 'zcta'>;
  /** counties: a state to zoom to. */
  scope?: string;
  /** Handed over one by one. `at` / `hold` are seconds from the scene start; omitted, they follow in order. */
  regions: readonly HighlightRegionInput[];
  format?: FormatPresetName | FormatSpec;
  source?: string;
  /** Tilt of the map in degrees (kit default 6; 0 turns the 3D mount off). */
  tilt?: number;
}

export interface FlyCalloutData {
  lat: number;
  lng: number;
  title: string;
  value?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  /** Seconds after the camera lands (default: staggered 1.2 s, 1.5 s, ...). */
  at?: number;
}

export interface FlyMapPinData {
  lat: number;
  lng: number;
  label?: string;
  /** Opts into a landing-timed spring and growing ground shadow; unset preserves the existing pin motion. */
  drop?: boolean;
}

export interface FlyToCitySceneData extends SceneBase {
  type: 'flyToCity';
  title: string;
  subtitle?: string;
  /** One of the ten baked cities. */
  city: BakedCityId;
  /** Optional camera pitch along each flight leg, in degrees (0..60). Default 0. */
  pitch?: number;
  /** Optional camera bearing along each flight leg, in degrees (-180..180). Default 0. */
  bearing?: number;
  /** Pre-flight dim amount for the base map and supporting layers (0..0.6). Default off. */
  dimOthers?: number;
  /** Country-scale beat before the dive: pins, an arc between two places, callouts. Omit all to fly straight in. */
  countryPins?: readonly FlyMapPinData[];
  arc?: {from: {lat: number; lng: number}; to: {lat: number; lng: number}};
  countryCallouts?: readonly FlyCalloutData[];
  /** City scale (inside the 14 km baked box around the city centre). */
  pins?: readonly FlyMapPinData[];
  route?: readonly {lat: number; lng: number}[];
  callouts?: readonly FlyCalloutData[];
  source?: string;
}

/** What a chartHeadline scene draws. Ids for focus, labels and markers are the bar/sector `label`, slope `name`, waterfall `label`, or line x value (and series `name`). */
export type ChartHeadlineChart =
  | MoreChart
  | {kind: 'bar'; data: readonly {label: string; value: number}[]; format?: FormatPresetName | FormatSpec; orientation?: 'vertical' | 'horizontal'}
  | {kind: 'line'; x: readonly (string | number)[]; series: readonly {name: string; values: readonly (number | null)[]}[]; format?: FormatPresetName | FormatSpec}
  | {kind: 'slope'; items: readonly {name: string; from: number; to: number}[]; leftLabel: string; rightLabel: string; format?: FormatPresetName | FormatSpec}
  | {kind: 'waterfall'; items: readonly {label: string; value: number; total?: boolean}[]; opening?: number; format?: FormatPresetName | FormatSpec}
  | {kind: 'sector'; data: readonly {label: string; value: number}[]; format?: FormatPresetName | FormatSpec};

export interface ChartHeadlineStep {
  /** Seconds from the scene start. Each step hands focus to the next. */
  at: number;
  focus: EmphasisFocus | readonly EmphasisFocus[];
  /** Caption shown while this step is in charge. */
  label?: string;
}

export interface ChartHeadlineLabel {
  /** Item id or index (bar / line only). */
  item: string | number;
  /** Series index (line / grouped charts). Default 0. */
  series?: number;
  /** Default: the value in the chart format. */
  text?: string;
  side?: 'auto' | 'top' | 'bottom' | 'left' | 'right';
  /** Seconds from the scene start. Default: shortly after the chart reveals. */
  at?: number;
}

export interface ChartHeadlineCompare {
  from: string | number;
  to: string | number;
  series?: number;
  mode?: 'ratio' | 'diff';
  /** Replaces the computed "2.1x" / "+$2,300". */
  text?: string;
  shape?: 'bracket' | 'arrow';
  /** Seconds from the scene start. */
  at?: number;
}

/** One claim, one chart: the title states the claim, emphasis steps point at the evidence. */
export interface ChartHeadlineSceneData extends SceneBase {
  type: 'chartHeadline';
  /** Mark skin: glass, flat, outline, gradient, minimal (kit/charts/skins). Default: the project skin, else the original look. */
  skin?: string;
  /** The claim, written as an action title ("Rent grew twice as fast as pay"). Required. */
  title: string;
  subtitle?: string;
  chart: ChartHeadlineChart;
  emphasis?: {steps: readonly ChartHeadlineStep[]; dimTo?: number};
  labels?: readonly ChartHeadlineLabel[];
  compare?: readonly ChartHeadlineCompare[];
  /** Plain source text. Wins over sourceIds. */
  source?: string;
  /** Dataset ids for sourceLine(); needs `manifest` (the video repo's data.manifest.json). */
  sourceIds?: readonly string[];
  manifest?: DataManifest;
  /** Seconds from the scene start the chart begins to reveal. Default 0.6. */
  reveal?: {start?: number};
}

export interface DeviceSceneData extends SceneBase {
  type: 'device';
  /** Object on stage: a phone lock screen (default), wallet card or generic app screen. */
  object?: 'lockScreen' | 'walletCard' | 'appScreen';
  eyebrow?: string;
  title: string;
  body?: string;
  /** lockScreen: clock and date text. */
  time?: string;
  date?: string;
  notifications?: readonly {app: string; title: string; body?: string; when?: string}[];
  /** walletCard: card details. */
  card?: {number?: string; holder?: string; expires?: string; brand?: string};
  /** appScreen: generic text fields that type in, followed by a rolling numeric result. Times are seconds from scene start. */
  fields?: readonly AppScreenField[];
  result?: AppScreenResult;
  /** Replaces the mock app screen inside the device frame with a public asset or absolute recording URL. */
  capture?: AppScreenCapture;
}

/** Channel intro sting as a scene. The channelPack comes from the project (JSON `channelPack`); `duration` is seconds, 1.2-3.0. */
export interface IntroSceneData extends SceneBase {
  type: 'intro';
  /** tile (default), bars or wordmark. */
  variant?: IntroVariant;
  /** Second the hit lands (inside the scene). Default 1.05. */
  hitAt?: number;
  /** Set by the episode compiler from the project's channelPack; required when rendering. */
  channelPack?: ChannelPack;
}

export type SceneDefinition =
  | HookSceneData
  | StatSceneData
  | RankingSceneData
  | ComparisonSceneData
  | WaterfallSceneData
  | LongRankingSceneData
  | BreakdownSceneData
  | MoneyBreakdownSceneData
  | BudgetBarSceneData
  | ValueChangeSceneData
  | VersusSceneData
  | RankChangeSceneData
  | StepChartSceneData
  | RecapSceneData
  | MethodSceneData
  | NeededVsEarnedSceneData
  | TakeawaySceneData
  | EndCardSceneData
  | ChapterSceneData
  | DisclaimerSceneData
  | MapHeroSceneData
  | ChoroplethSceneData
  | RegionHighlightSceneData
  | TileGridSceneData
  | StateMapSceneData
  | DotGridSceneData
  | FlyToCitySceneData
  | ChartHeadlineSceneData
  | DeviceSceneData
  | IntroSceneData;

export interface SceneTransitionWindow extends SceneTransition {
  kind: TransitionKind;
  duration: number;
  start: number;
  /** Movement tier of this transition (from the scene, the sequence, or the style pack). */
  tier?: MotionTier;
}

export interface ScenePlacement {
  scene: SceneDefinition;
  start: number;
  end: number;
  transition?: SceneTransitionWindow;
}

export interface SceneSequenceLayout {
  placements: readonly ScenePlacement[];
  duration: number;
}

export interface SceneSequenceOptions {
  transitionDuration?: number;
  transitionKind?: TransitionKind;
  /** Default movement tier for every scene that does not set `motionTier`. */
  motionTier?: MotionTier;
}

/** How much camera/parallax depth to add around each scene's content. Default 'off' keeps old videos unchanged. */
export type SceneDepthLevel = 'off' | 'subtle' | 'full';

export interface SceneSequenceRenderOptions {
  atmosphere?: AtmospherePreset | false;
  finish?: FinishLevel;
  kitRender?: {profile?: string};
  /** Wraps each scene's layers in DepthLayers (+ CameraRig at 'full') for slow parallax and per-layer elevation shadows. Default 'off'. */
  depth?: SceneDepthLevel;
  /** Where plates and objects load from: 'assets' (fetched files, default) or 'placeholder' (synthetic images drawn in code, for CI demos). */
  photos?: PhotoSource;
}
