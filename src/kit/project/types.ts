import type {DataManifest} from '../data/manifest';
import type {ChannelPack} from '../brand/channelPack';

/** Episode project: one `video.project.json` describes a whole video; `compileEpisode` turns it into scenes. */
export const EPISODE_FORMATS = ['shorts', 'long', 'square'] as const;
export type EpisodeFormat = (typeof EPISODE_FORMATS)[number];

export const EPISODE_LOOKS = ['ocean', 'aurora', 'graphite', 'paper'] as const;
export type EpisodeLook = (typeof EPISODE_LOOKS)[number];

export interface EpisodeScene {
  /** Unique within the project; expanded preset scenes get `<id>-<part>`. */
  id: string;
  /** A kit scene type (`hook`, `stat`, ...). Exactly one of `type` and `preset`. */
  type?: string;
  /** A named recipe (`countdown-short`, `before-after`, `top-10-recap`) that expands to several scenes. */
  preset?: string;
  /** Seconds. Required for `type`; presets use their own defaults. */
  duration?: number;
  /** Layout variant name (registry `layout`); same as `props.layout`. */
  layout?: string;
  /** Transition out of this scene: a name from the registry (push, blurDissolve, ..., cardFlip) or false for a cut. */
  transition?: string | false;
  /** Named camera move: slowPush, parallaxDrift or rackFocus. */
  camera?: string;
  /** 'calm' reduces movement for this scene. */
  motionTier?: 'normal' | 'calm';
  /** Literal scene fields (title, label, format, ...), passed through as given. */
  props?: Record<string, unknown>;
  /** Scene field -> `datasetId.path` into the dataset file (`rows.0.value`, `rows.5:10` for a slice). */
  bind?: Record<string, string>;
  /** Preset parameters (titles, `datasetId.path` strings, counts). */
  params?: Record<string, unknown>;
  /** Extra dataset ids for the source line (bound ids are added automatically). */
  sources?: string[];
  /** Script line ids spoken during this scene (each id used once per project). */
  lines?: string[];
}

export interface EpisodeProject {
  /** Opt-in type system: "ios" (Inter Display for display roles, iOS text styles). Absent = today's type. Apply with applyTypeSystem(theme, project.typeSystem). */
  typeSystem?: 'ios';
  version: 1;
  name: string;
  format: EpisodeFormat;
  /** A look (`ocean`, `aurora`, `graphite`, `paper`), a style pack name (`systemDark`, `money`, ...) or `{extends, overrides}` (docs/style-pack-api.md). */
  look: EpisodeLook | string | {extends: string; overrides?: {accent?: string; motion?: 'calm' | 'normal' | 'punchy'}};
  /** Channel identity (src/kit/brand). Required by `intro` scenes, which read it. */
  channelPack?: ChannelPack;
  /** Optional skin name (registry `skin`). */
  skin?: string;
  /** Script file (`id,text` CSV or a JSON array of `{id, text}`), relative to the project. */
  script?: string;
  /** Dataset ids used by the project; must exist in data.manifest.json. Bound ids need not be repeated. */
  datasets?: string[];
  /** Append a Sources scene for bound scenes that have no `source` slot. Default true. */
  autoSources?: boolean;
  scenes: EpisodeScene[];
}

export interface EpisodeIssue {
  /** Project file the issue is in (as given). */
  file: string;
  /** JSON path, e.g. `scenes[2].bind.value`. */
  path: string;
  message: string;
  /** `error` blocks compiling; `todo` is an UNKNOWN placeholder still to fill in. */
  level: 'error' | 'todo';
}

export interface EpisodeContext {
  /** Project file name, used in every issue. */
  file: string;
  manifest: DataManifest;
  /** Parsed dataset files by manifest id. Omit to skip path resolution (id checks still run). */
  datasets?: Readonly<Record<string, unknown>>;
  /** Ids from the script file. Omit to skip line checks. */
  scriptLineIds?: readonly string[];
}

export class EpisodeError extends Error {
  readonly issues: readonly EpisodeIssue[];
  constructor(issues: readonly EpisodeIssue[]) {
    super(issues.map((i) => `${i.file}: ${i.path}: ${i.message}`).join('\n'));
    this.name = 'EpisodeError';
    this.issues = issues;
  }
}
