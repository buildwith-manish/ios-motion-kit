/** Pure step path for tiered / threshold values: each tier holds `value` from its `from` until the next one. */
export interface Tier {from: number; value: number}
export interface StepGeometry {points: Array<{x: number; y: number}>; d: string}

export const stepPath = (tiers: readonly Tier[], xMax: number, width: number, height: number): StepGeometry => {
  if (!tiers.length) return {points: [], d: ''};
  if (tiers.some((t, i) => !Number.isFinite(t.from) || !Number.isFinite(t.value) || (i > 0 && t.from <= tiers[i - 1].from)) || !(xMax > tiers[tiers.length - 1].from)) {
    throw new RangeError('step tiers need finite, increasing thresholds below xMax');
  }
  const x0 = tiers[0].from;
  const values = tiers.map((t) => t.value);
  const lo = Math.min(0, ...values);
  const hi = Math.max(0, ...values);
  const px = (x: number) => ((x - x0) / (xMax - x0)) * width;
  const py = (v: number) => ((hi - v) / (hi - lo || 1)) * height;
  const points = tiers.flatMap((t, i) => [{x: px(t.from), y: py(t.value)}, {x: px(i + 1 < tiers.length ? tiers[i + 1].from : xMax), y: py(t.value)}]);
  return {points, d: points.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ')};
};
