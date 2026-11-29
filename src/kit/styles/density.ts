import type {DensityLimits, DensityName} from './types';

export const DENSITY: Record<DensityName, DensityLimits> = {
  airy: {headlineChars: 48, labelChars: 28, bullets: 4, rows: 6},
  balanced: {headlineChars: 64, labelChars: 36, bullets: 5, rows: 8},
  dense: {headlineChars: 84, labelChars: 48, bullets: 7, rows: 12},
};

export const densityLimits = (d: DensityName): DensityLimits => DENSITY[d];

/** Issues for the literal props of one scene (title/headline, label, bullets) against the density limits. Pure. */
export const checkPropsDensity = (props: Record<string, unknown>, d: DensityName): string[] => {
  const lim = DENSITY[d];
  const out: string[] = [];
  for (const k of ['title', 'headline'] as const) {
    const v = props[k];
    if (typeof v === 'string' && v.length > lim.headlineChars) out.push(`${k} has ${v.length} characters; the ${d} density allows ${lim.headlineChars}`);
  }
  if (typeof props.label === 'string' && props.label.length > lim.labelChars) out.push(`label has ${props.label.length} characters; the ${d} density allows ${lim.labelChars}`);
  if (Array.isArray(props.bullets) && props.bullets.length > lim.bullets) out.push(`${props.bullets.length} bullets; the ${d} density allows ${lim.bullets}`);
  return out;
};
