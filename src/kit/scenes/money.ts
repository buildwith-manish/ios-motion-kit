/** Pure helpers for the money breakdown ("where money goes"): mapping from old data, validation and the resolved model. */
import {consistentFormat} from '../text/consistentFormat';
import {FORMAT_PRESETS, type FormatSpec} from '../text/format';
import type {BreakdownSceneData, MoneyBreakdownSceneData, MoneyPart, MoneyStyle, SceneDefinition, WaterfallSceneData} from './types';

export const MONEY_STYLES: readonly MoneyStyle[] = ['waterfall', 'donut', 'stacked'];
export const MIN_MONEY_PARTS = 2;
export const MAX_MONEY_PARTS = 8;

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const text = (s: unknown): s is string => typeof s === 'string' && s.trim().length > 0;

const bad = (scene: {id?: unknown}, what: string): never => {
  throw new RangeError(`Scene "${String(scene.id)}" (breakdown): ${what}`);
};

/** True for data written in the money shape (`total` / `gross`, or parts with `amount`), as opposed to the old percent bar. */
export const isMoneyShape = (s: object): s is MoneyBreakdownSceneData => {
  const o = s as {total?: unknown; gross?: unknown; parts?: unknown};
  return o.total !== undefined || o.gross !== undefined || (Array.isArray(o.parts) && o.parts.some((p) => p !== null && typeof p === 'object' && 'amount' in p));
};

/** Old `breakdown` data in the money shape: the total is the sum of the parts and every part is money that went out. */
export const moneyFromBreakdown = (s: BreakdownSceneData, style: MoneyStyle): MoneyBreakdownSceneData => {
  const {parts, labelMode: _labelMode, style: _style, ...rest} = s;
  return {
    ...rest,
    style,
    total: parts.reduce((sum, p) => sum + p.value, 0),
    parts: parts.map((p) => ({id: p.id, label: p.label, amount: p.value})),
  };
};

/**
 * Old `waterfall` data in the money shape: negative steps become deductions. Positive steps are not parts of the money
 * shape, so they are added to the total (labelled "<start> plus additions"); what is left stays the same number.
 */
export const moneyFromWaterfall = (s: WaterfallSceneData, style: MoneyStyle): MoneyBreakdownSceneData => {
  const {startValue, steps, end, highlight, style: _style, type: _type, ...rest} = s;
  const gains = steps.filter((x) => x.delta > 0);
  const parts = steps.filter((x) => !(x.delta > 0)).map((x) => ({id: x.id, label: x.label, amount: x.delta === 0 ? 0 : -x.delta}));
  return {
    ...rest,
    type: 'breakdown',
    style,
    total: gains.reduce((sum, g) => sum + g.delta, startValue.value),
    totalLabel: gains.length ? `${startValue.label} plus additions` : startValue.label,
    leftLabel: end?.label,
    parts,
    highlight: parts.some((p) => p.id === highlight) ? highlight : undefined,
  };
};

/** The money data a scene asks for, or undefined when it keeps its old look (old data without `style`). */
export const moneySceneOf = (scene: SceneDefinition): MoneyBreakdownSceneData | undefined => {
  if (scene.type === 'breakdown') {
    if (isMoneyShape(scene)) return scene;
    const old = scene as BreakdownSceneData;
    return old.style === undefined ? undefined : moneyFromBreakdown(old, old.style);
  }
  if (scene.type === 'waterfall' && scene.style !== undefined) return moneyFromWaterfall(scene, scene.style);
  return undefined;
};

/** Floating point slack when comparing sums of money. */
const slack = (total: number): number => 1e-9 * Math.max(1, Math.abs(total));

const sumOf = (parts: readonly MoneyPart[], kind: 'deduction' | 'keep'): number => parts.reduce((sum, p) => ((p.kind ?? 'deduction') === kind ? sum + p.amount : sum), 0);

/** Throws a RangeError that names the scene and the field. */
export const validateMoneyData = (s: MoneyBreakdownSceneData): void => {
  if (!text(s.title)) bad(s, 'title is required');
  if (!MONEY_STYLES.includes(s.style)) bad(s, `style must be one of ${MONEY_STYLES.join(', ')} (got ${JSON.stringify(s.style)})`);
  const parts = s.parts;
  if (!Array.isArray(parts) || parts.length < MIN_MONEY_PARTS || parts.length > MAX_MONEY_PARTS) {
    bad(s, `parts needs ${MIN_MONEY_PARTS} to ${MAX_MONEY_PARTS} entries (got ${Array.isArray(parts) ? parts.length : typeof parts})`);
  }
  const ids = new Set<string>();
  parts.forEach((p, i) => {
    if (!text(p?.id)) bad(s, `parts[${i}].id is required`);
    if (ids.has(p.id)) bad(s, `parts[${i}].id "${p.id}" is used twice; part ids must be unique`);
    ids.add(p.id);
    if (!text(p.label)) bad(s, `parts[${i}] ("${p.id}").label is required`);
    if (!finite(p.amount)) bad(s, `parts[${i}] ("${p.id}").amount must be a finite number (got ${String(p.amount)})`);
    if (p.amount < 0) bad(s, `parts[${i}] ("${p.id}").amount must be 0 or more (got ${p.amount}); a deduction is written as a positive amount`);
    if (p.kind !== undefined && p.kind !== 'deduction' && p.kind !== 'keep') bad(s, `parts[${i}] ("${p.id}").kind must be "deduction" or "keep" (got ${JSON.stringify(p.kind)})`);
  });
  if ((s.total === undefined) === (s.gross === undefined)) bad(s, 'give exactly one of total or gross');
  const field = s.total === undefined ? 'gross' : 'total';
  const total = (s.total ?? s.gross) as number;
  if (!finite(total)) bad(s, `${field} must be a finite number (got ${String(total)})`);
  if (total <= 0) bad(s, `${field} must be greater than 0 (got ${total})`);
  const out = sumOf(parts, 'deduction');
  const kept = sumOf(parts, 'keep');
  if (out > total + slack(total)) bad(s, `deductions (${out}) exceed the ${field} (${total}) by ${out - total}`);
  if (kept > total - out + slack(total)) bad(s, `kept parts (${kept}) are more than what is left after deductions (${total - out})`);
  if (s.highlight !== undefined && !ids.has(s.highlight)) bad(s, `highlight "${s.highlight}" is not a part id (${[...ids].join(', ')})`);
  for (const key of ['totalLabel', 'leftLabel'] as const) if (s[key] !== undefined && !text(s[key])) bad(s, `${key} must be a non-empty string when given`);
  if (s.centre !== undefined && s.centre !== 'total' && s.centre !== 'remainder') bad(s, `centre must be "total" or "remainder" (got ${JSON.stringify(s.centre)})`);
  const f: unknown = s.format;
  if (f !== undefined && !((typeof f === 'string' && Object.prototype.hasOwnProperty.call(FORMAT_PRESETS, f)) || (typeof f === 'object' && f !== null && !Array.isArray(f)))) {
    bad(s, `format must be a preset name (${Object.keys(FORMAT_PRESETS).join(', ')}) or a format object (got ${JSON.stringify(f)})`);
  }
};

/** One slice of the total: a part, or the unnamed rest of what is left. */
export interface MoneySegment {
  /** Part id; the rest segment has no part and uses `REST_ID`. */
  id: string;
  label: string;
  amount: number;
  kind: 'deduction' | 'keep' | 'rest';
  /** 0..1 of the total. */
  share: number;
  /** Running value before and after this slice is taken off the total. */
  from: number;
  to: number;
}

export const REST_ID = '$rest';

export interface MoneyModel {
  title: string;
  style: MoneyStyle;
  total: number;
  totalLabel: string;
  /** What is left: the total minus every deduction (kept parts are included). */
  left: number;
  leftLabel: string;
  /** Deductions in data order, then kept parts, then the rest of what is left (when it is not zero). */
  segments: MoneySegment[];
  highlight?: string;
  /** One unit and precision for every figure on screen. */
  spec: FormatSpec;
  centre: 'total' | 'remainder';
}

/** Validated, ordered figures. The three styles all draw this. */
export const moneyModel = (s: MoneyBreakdownSceneData): MoneyModel => {
  validateMoneyData(s);
  const total = (s.total ?? s.gross) as number;
  const clean = (n: number): number => (Math.abs(n) <= slack(total) ? 0 : n);
  const left = clean(total - sumOf(s.parts, 'deduction'));
  const rest = clean(left - sumOf(s.parts, 'keep'));
  const leftLabel = s.leftLabel ?? 'What is left';
  const hasKeep = s.parts.some((p) => p.kind === 'keep');
  const ordered: {id: string; label: string; amount: number; kind: MoneySegment['kind']}[] = [
    ...s.parts.filter((p) => p.kind !== 'keep').map((p) => ({id: p.id, label: p.label, amount: p.amount, kind: 'deduction' as const})),
    ...s.parts.filter((p) => p.kind === 'keep').map((p) => ({id: p.id, label: p.label, amount: p.amount, kind: 'keep' as const})),
    ...(rest > 0 ? [{id: REST_ID, label: hasKeep ? 'Not set aside' : leftLabel, amount: rest, kind: 'rest' as const}] : []),
  ];
  let running = total;
  const segments = ordered.map((x) => {
    const from = running;
    running = clean(running - x.amount);
    return {...x, share: x.amount / total, from, to: running};
  });
  return {
    title: s.title,
    style: s.style,
    total,
    totalLabel: s.totalLabel ?? (s.gross !== undefined ? 'Gross pay' : 'Total'),
    left,
    leftLabel,
    segments,
    highlight: s.highlight,
    spec: consistentFormat([total, left, ...s.parts.map((p) => p.amount)], s.format ?? 'int'),
    centre: s.centre ?? 'total',
  };
};

/** Called from layoutSceneSequence, so bad data fails before any frame renders. Old data without `style` is not checked here. */
export const validateMoney = (scene: SceneDefinition): void => {
  const money = moneySceneOf(scene);
  if (money) validateMoneyData(money);
};
