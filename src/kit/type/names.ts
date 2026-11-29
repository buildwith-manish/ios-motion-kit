/** Pure name lists of the type system (no imports, so the project registry can read them without cycles). */
export const TYPE_SYSTEMS = ['ios'] as const;
export type TypeSystemName = (typeof TYPE_SYSTEMS)[number];

/** iOS text-style scale, largest to smallest. */
export const IOS_TEXT_STYLE_NAMES = ['largeTitle', 'title1', 'title2', 'title3', 'headline', 'body', 'callout', 'subhead', 'footnote', 'caption'] as const;
export type IosTextStyleName = (typeof IOS_TEXT_STYLE_NAMES)[number];

/** Number looks (pack accent) and the rounded role. */
export const NUMBER_STYLE_NAMES = ['numberTabular', 'numberGradient', 'numberOutline'] as const;
export type NumberStyleName = (typeof NUMBER_STYLE_NAMES)[number];
export const ROUNDED_STYLE_NAMES = ['roundedBadge', 'roundedTimer'] as const;
export type RoundedStyleName = (typeof ROUNDED_STYLE_NAMES)[number];

/** Kinetic variants added by this part (the older set: LineMaskReveal, NumberToWord, EmphasisScale). */
export const KINETIC_VARIANT_NAMES = ['trackingSettle', 'baselineCascade'] as const;
export type KineticVariantName = (typeof KINETIC_VARIANT_NAMES)[number];

/** Everything a scene may name as `textStyle`. */
export const TEXT_STYLE_NAMES: readonly string[] = [...IOS_TEXT_STYLE_NAMES, ...NUMBER_STYLE_NAMES, ...ROUNDED_STYLE_NAMES, ...KINETIC_VARIANT_NAMES];
