/** Pure shares for a single stacked bar. */
export interface StackedPart {id: string; label: string; value: number}
export interface StackedShare extends StackedPart {
  /** 0..1 left edge and width. */
  x: number;
  share: number;
  /** Whole percent; the set always sums to 100 (largest remainder). */
  percent: number;
}

export const stackedShares = (parts: readonly StackedPart[]): StackedShare[] => {
  if (parts.some((p) => !Number.isFinite(p.value) || p.value < 0)) throw new RangeError('stacked parts need finite values >= 0');
  const total = parts.reduce((a, p) => a + p.value, 0);
  if (total <= 0) return parts.map((p) => ({...p, x: 0, share: 0, percent: 0}));
  const raw = parts.map((p) => (p.value / total) * 100);
  const percent = raw.map(Math.floor);
  const order = raw.map((r, i) => [r - percent[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  const left = 100 - percent.reduce((a, b) => a + b, 0);
  for (let k = 0; k < left; k++) percent[order[k][1]]++;
  let x = 0;
  return parts.map((p, i) => {
    const share = p.value / total;
    const out = {...p, x, share, percent: percent[i]};
    x += share;
    return out;
  });
};
