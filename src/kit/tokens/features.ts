/**
 * OpenType features for money: tabular figures + case-sensitive forms (currency signs and +/- sit at cap height); optional slashed zero.
 * @example <span style={{fontFeatureSettings: moneyFeatures({zero: true})}}>$12,400</span>
 */
export const moneyFeatures = (opts: {zero?: boolean} = {}): string => `"tnum" 1, "case" 1${opts.zero ? ', "zero" 1' : ''}`;
