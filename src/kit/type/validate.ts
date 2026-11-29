import {unknownNameMessage, validNames} from '../project/registries';
import {TYPE_SYSTEMS} from './names';

export interface TypeIssue {file: string; path: string; message: string}

/** `file: path: message`, the format every kit validator prints. */
export const formatTypeIssue = (i: TypeIssue): string => `${i.file}: ${i.path}: ${i.message}`;

/** `typeSystem` in video.project.json: absent or "ios". */
export const validateTypeSystem = (value: unknown, file: string, path: string = 'typeSystem'): TypeIssue[] =>
  value === undefined || (typeof value === 'string' && (TYPE_SYSTEMS as readonly string[]).includes(value))
    ? []
    : [{file, path, message: `unknown type system ${JSON.stringify(value)} (valid: ${TYPE_SYSTEMS.join(', ')})`}];

/** A `textStyle` name (iOS scale, number looks, rounded role, kinetic variants): unknown names list every valid value. */
export const validateTextStyleName = (value: unknown, file: string, path: string = 'textStyle'): TypeIssue[] => {
  if (typeof value !== 'string') return [{file, path, message: `text style must be a string (valid: ${validNames('textStyle').join(', ')})`}];
  const m = unknownNameMessage('textStyle', value);
  return m ? [{file, path, message: m}] : [];
};

/** Options of a kinetic text block as plain JSON: variant, text, optional maxLines. */
export const validateKineticSpec = (v: unknown, file: string, path: string = 'kinetic'): TypeIssue[] => {
  const out: TypeIssue[] = [];
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return [{file, path, message: 'must be an object {variant, text}'}];
  const o = v as Record<string, unknown>;
  const variants = ['trackingSettle', 'baselineCascade'];
  if (typeof o.variant !== 'string' || !variants.includes(o.variant)) out.push({file, path: `${path}.variant`, message: `unknown kinetic variant ${JSON.stringify(o.variant)} (valid: ${variants.join(', ')})`});
  if (typeof o.text !== 'string' || !o.text.trim()) out.push({file, path: `${path}.text`, message: 'text must be a non-empty string'});
  if (o.maxLines !== undefined && !(Number.isInteger(o.maxLines) && (o.maxLines as number) >= 1 && (o.maxLines as number) <= 6)) out.push({file, path: `${path}.maxLines`, message: 'maxLines must be an integer 1..6'});
  return out;
};
