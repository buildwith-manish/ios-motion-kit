/** Pure layout for a start -> steps -> end waterfall. Values only; no pixels, no time, so it is fps independent. */
export interface WaterfallStepInput {id: string; label: string; delta: number}
export interface WaterfallPoint {id: string; label: string; value: number}
export interface FlowBar {
  id: string;
  label: string;
  kind: 'start' | 'gain' | 'drop' | 'end';
  /** Running value where the bar begins and ends. */
  from: number;
  to: number;
  /** What the bar's figure shows: the delta for steps, the total for start / end. */
  value: number;
}
export interface FlowLayout {bars: FlowBar[]; total: number; min: number; max: number}

export const flowLayout = (start: WaterfallPoint, steps: readonly WaterfallStepInput[], end?: {id?: string; label: string}): FlowLayout => {
  if (!Number.isFinite(start.value) || steps.some((s) => !Number.isFinite(s.delta))) throw new RangeError('waterfall values must be finite');
  const bars: FlowBar[] = [{id: start.id, label: start.label, kind: 'start', from: 0, to: start.value, value: start.value}];
  let total = start.value;
  for (const s of steps) {
    bars.push({id: s.id, label: s.label, kind: s.delta < 0 ? 'drop' : 'gain', from: total, to: total + s.delta, value: s.delta});
    total += s.delta;
  }
  if (end) bars.push({id: end.id ?? 'end', label: end.label, kind: 'end', from: 0, to: total, value: total});
  const all = bars.flatMap((b) => [b.from, b.to]);
  return {bars, total, min: Math.min(0, ...all), max: Math.max(0, ...all)};
};

/** 0..1 position of a value from the top of the plot. */
export const flowY = (layout: Pick<FlowLayout, 'min' | 'max'>, v: number): number => (layout.max - v) / (layout.max - layout.min || 1);
