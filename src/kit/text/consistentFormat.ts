/** One rounding / suffix style for a whole set of figures, so "$43.8K" never sits next to "$43,800". Pure. */
import {resolveSpec, type FormatPresetName, type FormatSpec} from './format';

const UNITS: ReadonlyArray<[number, string]> = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];

/**
 * Returns a non-compact spec every value of the set can share (works with formatNumber and NumberText).
 * Compact presets use ONE unit, picked from the smallest non-zero value (full digits if any is below 1,000), and one
 * decimal count (0 when every scaled value is whole or >= 100, else 1). Other presets pass through, resolved.
 */
export const consistentFormat = (values: readonly number[], preset: FormatPresetName | FormatSpec = 'int'): FormatSpec => {
  const s = resolveSpec(preset);
  if (!s.compact) return s;
  const base = s.scale ?? 1;
  const abs = values.map((v) => Math.abs(v * base)).filter((v) => Number.isFinite(v) && v > 0);
  const min = abs.length ? Math.min(...abs) : 0;
  const unit = UNITS.find(([size]) => min >= size);
  const size = unit ? unit[0] : 1;
  const whole = abs.every((v) => v / size >= 100 || Math.abs(v / size - Math.round(v / size)) < 0.05);
  return {...s, compact: false, scale: base / size, suffix: (unit ? unit[1] : '') + (s.suffix ?? ''), decimals: unit && !whole ? 1 : 0, consistentDecimals: true};
};
