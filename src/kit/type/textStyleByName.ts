import type {CSSProperties} from 'react';
import {unknownNameMessage} from '../project/registries';
import type {Theme} from '../tokens/types';
import {iosTextStyle, type IosTextOptions} from './iosType';
import {IOS_TEXT_STYLE_NAMES, KINETIC_VARIANT_NAMES, NUMBER_STYLE_NAMES, ROUNDED_STYLE_NAMES, type IosTextStyleName, type NumberStyleName, type RoundedStyleName} from './names';
import {numberStyle, roundedStyle} from './numberStyles';

const has = (list: readonly string[], v: string): boolean => list.includes(v);

/**
 * CSS for any registered `textStyle` name that is a style (iOS scale, number looks, rounded role). Kinetic variant names
 * return undefined: render them with <KineticText variant=...>. Unknown names throw with the list of valid values.
 * @example textStyleByName(theme, 'title2', {color: 'secondary'})
 */
export const textStyleByName = (theme: Theme, name: string, opts: IosTextOptions = {}): CSSProperties | undefined => {
  if (has(IOS_TEXT_STYLE_NAMES, name)) return iosTextStyle(theme, name as IosTextStyleName, opts);
  if (has(NUMBER_STYLE_NAMES, name)) return numberStyle(theme, name as NumberStyleName, {scale: opts.scale});
  if (has(ROUNDED_STYLE_NAMES, name)) return roundedStyle(theme, name as RoundedStyleName, {scale: opts.scale});
  if (has(KINETIC_VARIANT_NAMES, name)) return undefined;
  throw new Error(unknownNameMessage('textStyle', name) ?? `unknown text style "${name}"`);
};
