import type {FormatPresetName, FormatSpec} from '../../text/format';

type Fmt = FormatPresetName | FormatSpec;

/** The extra chart kinds, plain JSON (usable as `chart` of a chartHeadline scene). Item ids for emphasis are the labels / names / dates noted per kind. */
export type MoreChart =
  /** ids: label. */
  | {kind: 'lollipop'; data: readonly {label: string; value: number | null}[]; format?: Fmt; orientation?: 'vertical' | 'horizontal'; stem?: boolean}
  /** ids: label. Delta is shown with an arrow and sign, never colour alone. */
  | {kind: 'dumbbell'; items: readonly {label: string; from: number | null; to: number | null}[]; fromLabel?: string; toLabel?: string; format?: Fmt}
  /** Rank over time (highest value = rank 1, recomputed per period). ids: series name. */
  | {kind: 'bump'; x: readonly (string | number)[]; series: readonly {name: string; values: readonly (number | null)[]}[]}
  /** Area is proportional to value. ids: label. */
  | {kind: 'treemap'; data: readonly {label: string; value: number}[]; format?: Fmt}
  /** Weeks as columns, Monday first. ids: ISO date "YYYY-MM-DD". */
  | {kind: 'calendar'; days: readonly {date: string; value: number | null}[]; format?: Fmt; levels?: number}
  /** One value on a dial. ids: label. */
  | {kind: 'gauge'; label: string; value: number; min?: number; max?: number; target?: number; format?: Fmt; shape?: 'dial' | 'ring' | 'half'}
  /** One source split into parts (paycheck). ids: item label. */
  | {kind: 'flow'; source: string; items: readonly {label: string; value: number}[]; format?: Fmt}
  /** Raw values binned. ids: bin label "from-to" in `format`. */
  | {kind: 'histogram'; values: readonly (number | null)[]; bins?: number; range?: readonly [number, number]; format?: Fmt}
  /** Value bar vs target tick over qualitative ranges. ids: label. */
  | {kind: 'bullet'; items: readonly {label: string; value: number; target?: number; ranges?: readonly number[]}[]; format?: Fmt}
  /** ids: label. */
  | {kind: 'scatter'; items: readonly {label: string; x: number | null; y: number | null; size?: number}[]; xLabel?: string; yLabel?: string; format?: Fmt; xFormat?: Fmt};

export type MoreChartKind = MoreChart['kind'];
export const MORE_CHART_KINDS: readonly MoreChartKind[] = ['lollipop', 'dumbbell', 'bump', 'treemap', 'calendar', 'gauge', 'flow', 'histogram', 'bullet', 'scatter'];
export const isMoreChart = (c: unknown): c is MoreChart => typeof c === 'object' && c !== null && (MORE_CHART_KINDS as readonly unknown[]).includes((c as {kind?: unknown}).kind);
