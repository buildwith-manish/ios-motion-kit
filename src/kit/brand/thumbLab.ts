import {ensureContrast, parseColor, ratio, rgbToHex, type RGB} from '../tokens/contrast';
import type {Theme} from '../tokens/types';

/** Thumbnail lab: data-driven layouts with named slots, lint, gain/loss badge, variants, series guard, formulas. Pure (no React, no Remotion). */
export const THUMB_W = 1280;
export const THUMB_H = 720;
/** Width of the small preview YouTube shows in dense lists; lint and review previews use it. */
export const PREVIEW_W = 168;
export type ThumbBox = {left: number; top: number; right: number; bottom: number};
/** Bottom-right zone covered by YouTube's duration badge. Nothing may enter it. */
export const BADGE_ZONE: Readonly<ThumbBox> = {left: 1090, top: 626, right: 1280, bottom: 720};

export type ThumbLayout = 'faceNumber' | 'beforeAfter' | 'versus' | 'question' | 'timelineStrip';
export const THUMB_LAYOUTS: readonly ThumbLayout[] = ['faceNumber', 'beforeAfter', 'versus', 'question', 'timelineStrip'];
export type FaceCrop = 'tight' | 'medium' | 'wide';
export const FACE_CROPS: readonly FaceCrop[] = ['tight', 'medium', 'wide'];
export interface ThumbVariants {headlines?: string[]; crops?: FaceCrop[]; accents?: string[]}
export interface ThumbSpec {
  id?: string;
  layout: ThumbLayout;
  /** faceNumber / question / timelineStrip / beforeAfter (short). */
  headline?: string;
  /** faceNumber hero number; question: small number hint. */
  number?: string;
  before?: string;
  after?: string;
  /** beforeAfter captions, default BEFORE / AFTER (they count as words). */
  captions?: [string, string];
  left?: string;
  right?: string;
  /** timelineStrip: 2-5 labels. */
  ticks?: string[];
  /** Gain/loss badge (faceNumber, beforeAfter). */
  badge?: {value: number; unit?: string};
  /** Face cutout: src is a licensed transparent PNG (docs/assets.md); omitted = drawn placeholder. */
  face?: {src?: string; crop: FaceCrop};
  /** #RRGGBB override of the channel accent for this thumbnail. */
  accent?: string;
  variants?: ThumbVariants;
}

export type SlotKind = 'text' | 'number' | 'face' | 'badge' | 'strip' | 'brand';
export interface Slot {
  name: string; kind: SlotKind; box: ThumbBox;
  /** Text lines (already wrapped) for text, number and badge slots. */
  lines?: string[]; fontPx?: number;
  /** Counts as a focal element (the psychology budget: at most 3). */
  focal: boolean;
  /** Its words count towards the 4-word budget. */
  words: boolean;
  ink?: 'text' | 'accentText' | 'onAccent'; surface?: 'bg' | 'accent';
  role?: 'hero' | 'secondary' | 'label';
  /** badge: gain/loss parts. */
  gl?: GainLoss;
  crop?: FaceCrop;
}

export const wordCount = (text: string): number => text.trim().split(/\s+/).filter((w) => /[\p{L}\p{N}$€£]/u.test(w)).length;
const box = (left: number, top: number, right: number, bottom: number): ThumbBox => ({left, top, right, bottom});
const W = (b: ThumbBox) => b.right - b.left;
const H = (b: ThumbBox) => b.bottom - b.top;
const AVG = 0.62; // average bold glyph width in em for caps/digits

/** Best fit of `text` in a box: one line, or up to `maxLines` balanced lines; returns the largest font size (px) and the lines. */
export const fitThumbText = (text: string, w: number, h: number, maxPx: number, maxLines = 2): {fontPx: number; lines: string[]} => {
  const words = text.trim().split(/\s+/).filter(Boolean);
  let best = {fontPx: 0, lines: [text.trim()]};
  for (let n = 1; n <= Math.min(maxLines, Math.max(1, words.length)); n++) {
    const lines = splitLines(words, n);
    const widest = Math.max(...lines.map((l) => l.length), 1);
    const px = Math.floor(Math.min(maxPx, w / (widest * AVG), h / (1.05 * n)));
    if (px > best.fontPx) best = {fontPx: px, lines};
  }
  return best;
};
const splitLines = (words: string[], n: number): string[] => {
  if (n === 1) return [words.join(' ')];
  let best: string[] = [words.join(' ')]; let score = Infinity;
  const rec = (start: number, left: number, acc: string[]) => {
    if (left === 1) { const l = [...acc, words.slice(start).join(' ')]; const s = Math.max(...l.map((x) => x.length)); if (s < score) { score = s; best = l; } return; }
    for (let i = start + 1; i <= words.length - (left - 1); i++) rec(i, left - 1, [...acc, words.slice(start, i).join(' ')]);
  };
  rec(0, n, []);
  return best;
};

export interface GainLoss {tone: 'gain' | 'loss' | 'flat'; sign: '+' | '−' | ''; arrow: 'up' | 'down' | 'flat'; text: string}
/**
 * Gain/loss badge parts. Meaning never depends on colour: the sign (+ or −) and the arrow direction always carry it.
 * @example gainLoss(12.5, '%') // {tone: 'gain', sign: '+', arrow: 'up', text: '+12.5%'}
 */
export const gainLoss = (value: number, unit = '%'): GainLoss => {
  const abs = Math.abs(value);
  const n = abs.toLocaleString('en-US', {maximumFractionDigits: 1});
  const prefix = ['$', '€', '£'].includes(unit);
  const body = (sign: string) => (prefix ? `${sign}${unit}${n}` : `${sign}${n}${unit}`);
  if (value > 0) return {tone: 'gain', sign: '+', arrow: 'up', text: body('+')};
  if (value < 0) return {tone: 'loss', sign: '−', arrow: 'down', text: body('−')};
  return {tone: 'flat', sign: '', arrow: 'flat', text: body('')};
};

const FACE_H: Record<FaceCrop, number> = {tight: 640, medium: 560, wide: 480};
const badgeSlot = (spec: ThumbSpec, b: ThumbBox): Slot[] => {
  if (!spec.badge) return [];
  const gl = gainLoss(spec.badge.value, spec.badge.unit ?? '%');
  return [{name: 'badge', kind: 'badge', box: b, lines: [gl.text], fontPx: Math.floor(H(b) * 0.72), focal: true, words: false, ink: 'onAccent', surface: 'accent', role: 'secondary', gl}];
};
const text = (name: string, t: string, b: ThumbBox, maxPx: number, o: Partial<Slot> & {maxLines?: number} = {}): Slot => {
  const {maxLines, ...rest} = o; const f = fitThumbText(t, W(b), H(b), maxPx, maxLines ?? 2);
  return {name, kind: 'text', box: b, lines: f.lines, fontPx: f.fontPx, focal: false, words: true, ink: 'text', surface: 'bg', ...rest};
};

/** All slots of a thumbnail (canvas px, 1280x720), the single source for rendering and lint. Pure and deterministic. */
export const layoutSlots = (spec: ThumbSpec): Slot[] => {
  const brand: Slot = {name: 'brand', kind: 'brand', box: box(32, 28, 96, 92), focal: false, words: false};
  switch (spec.layout) {
    case 'faceNumber': {
      const crop = spec.face?.crop ?? 'medium'; const fh = FACE_H[crop]; const fw = Math.round(fh * 0.8); const cl = 24 + fw + 32;
      return [brand,
        {name: 'face', kind: 'face', box: box(24, THUMB_H - fh, 24 + fw, THUMB_H), focal: true, words: false, crop},
        text('number', spec.number ?? '', box(cl, 150, 1232, 380), 220, {kind: 'number', focal: true, words: false, ink: 'accentText', role: 'hero', maxLines: 1}),
        text('headline', spec.headline ?? '', box(cl, 400, 1232, 520), 84, {role: 'label'}),
        ...badgeSlot(spec, box(cl, 520, cl + 380, 620))];
    }
    case 'beforeAfter': {
      const [cb, ca] = spec.captions ?? ['BEFORE', 'AFTER'];
      return [brand,
        ...(spec.headline ? [text('headline', spec.headline, box(120, 36, 1232, 130), 72, {maxLines: 1, role: 'label'})] : []),
        text('before', spec.before ?? '', box(48, 150, 620, 370), 200, {kind: 'number', focal: true, words: false, ink: 'text', maxLines: 1}),
        text('after', spec.after ?? '', box(660, 150, 1232, 370), 200, {kind: 'number', focal: true, words: false, ink: 'accentText', role: 'hero', maxLines: 1}),
        text('captionBefore', cb, box(48, 380, 620, 460), 72, {maxLines: 1, role: 'label'}),
        text('captionAfter', ca, box(660, 380, 1232, 460), 72, {maxLines: 1, role: 'label'}),
        ...badgeSlot(spec, box(450, 490, 830, 600))];
    }
    case 'versus':
      return [brand,
        text('left', spec.left ?? '', box(48, 130, 560, 560), 170, {focal: true, role: 'secondary'}),
        text('vs', 'VS', box(580, 270, 700, 390), 90, {focal: true, ink: 'accentText', maxLines: 1}),
        text('right', spec.right ?? '', box(720, 130, 1232, 560), 170, {focal: true, ink: 'accentText', role: 'hero'})];
    case 'question': {
      const crop = spec.face?.crop ?? 'medium'; const fh = FACE_H[crop]; const fw = Math.round(fh * 0.75);
      return [brand,
        text('headline', spec.headline ?? '', box(64, 120, spec.face ? 700 : 1100, 480), 190, {focal: true, role: 'hero', ink: 'text', maxLines: 3}),
        ...(spec.number ? [text('hint', spec.number, box(64, 500, 640, 610), 84, {kind: 'number', words: false, ink: 'accentText', maxLines: 1, role: 'secondary'})] : []),
        ...(spec.face ? [{name: 'face', kind: 'face' as const, box: box(1060 - fw, THUMB_H - fh, 1060, THUMB_H), focal: true, words: false, crop}] : [])];
    }
    case 'timelineStrip': {
      const ticks = spec.ticks ?? []; const strip = box(64, 390, 1216, 560); const tw = W(strip) / Math.max(1, ticks.length);
      return [brand,
        text('headline', spec.headline ?? '', box(64, 100, 1100, 300), 150, {focal: true, role: 'hero', maxLines: 2}),
        {name: 'strip', kind: 'strip', box: strip, focal: true, words: false},
        ...ticks.map((t, i) => text(`tick${i + 1}`, t, box(strip.left + i * tw + 8, strip.top + 24, strip.left + (i + 1) * tw - 8, strip.bottom - 24), 80, {kind: 'number', words: false, ink: i === ticks.length - 1 ? 'accentText' : 'text', maxLines: 1}))];
    }
  }
};

export type Level = 'warn' | 'error';
export interface ThumbFinding {rule: string; level: Level; detail: string; slot?: string}
export interface ThumbLintCfg {maxWords: number; maxFocal: number; minTextPx: number; minContrast: number; minFaceHeightPx: number}
export const THUMB_LINT: Readonly<ThumbLintCfg> = {maxWords: 4, maxFocal: 3, minTextPx: 9, minContrast: 4.5, minFaceHeightPx: 30};
export interface ThumbColors {text: string; accentText: string; bg: string; accent: string; onAccent: string}
/** Colours the lint needs, from a theme's tokens. */
export const thumbColors = (theme: Theme): ThumbColors => ({text: theme.colors.text.primary, accentText: theme.colors.accentText, bg: theme.colors.background.base, accent: theme.colors.accent, onAccent: theme.colors.onAccent});

const inter = (a: ThumbBox, b: ThumbBox) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0;

/**
 * Pure thumbnail lint on slots: at most 4 words and 3 focal elements, text height after downscaling to 168 px wide,
 * contrast, minimum face height (at 168 px) and the duration-badge safe zone. Warnings by default, errors with strict.
 */
export const lintThumb = (slots: Slot[], colors: ThumbColors, opts: {strict?: boolean; cfg?: Partial<ThumbLintCfg>} = {}): ThumbFinding[] => {
  const cfg = {...THUMB_LINT, ...opts.cfg}; const level: Level = opts.strict ? 'error' : 'warn'; const k = PREVIEW_W / THUMB_W;
  const out: ThumbFinding[] = []; const add = (rule: string, detail: string, slot?: string) => out.push({rule, level, detail, ...(slot ? {slot} : {})});
  const words = slots.filter((s) => s.words).reduce((n, s) => n + wordCount((s.lines ?? []).join(' ')), 0);
  if (words > cfg.maxWords) add('words', `${words} words, max ${cfg.maxWords}`);
  const focal = slots.filter((s) => s.focal).length;
  if (focal > cfg.maxFocal) add('focal', `${focal} focal elements, max ${cfg.maxFocal}`);
  for (const s of slots) {
    if (s.lines && s.fontPx !== undefined && s.lines.join('').length > 0) {
      const px = s.fontPx * k;
      if (px < cfg.minTextPx) add('text-height', `${s.fontPx} px is ${px.toFixed(1)} px at ${PREVIEW_W} px wide, min ${cfg.minTextPx}`, s.name);
      const fg = parseColor(colors[s.ink ?? 'text']).rgb as RGB; const bg = parseColor(colors[s.surface === 'accent' ? 'accent' : 'bg']).rgb as RGB;
      const r = ratio(fg, bg);
      if (r < cfg.minContrast) add('contrast', `${r.toFixed(2)}:1 < ${cfg.minContrast}:1`, s.name);
    }
    if (s.kind === 'face') { const fh = H(s.box) * k; if (fh < cfg.minFaceHeightPx) add('face-size', `face is ${fh.toFixed(0)} px tall at ${PREVIEW_W} px wide, min ${cfg.minFaceHeightPx}`, s.name); }
    if (inter(s.box, BADGE_ZONE)) add('badge-zone', 'enters the bottom-right duration badge zone', s.name);
  }
  return out;
};

/** Stable fingerprint of what a viewer sees: layout, headline text, face crop, accent. */
const fp = (s: ThumbSpec) => JSON.stringify([s.layout, s.headline ?? s.number ?? s.left ?? '', s.face?.crop ?? 'none', (s.accent ?? '').toLowerCase()]);
const nextCrop = (c: FaceCrop | undefined): FaceCrop => FACE_CROPS[(FACE_CROPS.indexOf(c ?? 'medium') + 1) % FACE_CROPS.length] as FaceCrop;
export interface ThumbVariant {id: 'a' | 'b' | 'c'; changed: string[]; spec: ThumbSpec}
/**
 * One spec -> 3 versions for YouTube Test & Compare: a = base, b = alternative headline, c = another face crop (and accent when given).
 * Needs variants.headlines[0]. Pure and deterministic.
 */
export const makeVariants = (spec: ThumbSpec): ThumbVariant[] => {
  const alt = spec.variants?.headlines?.[0];
  if (!alt) throw new RangeError('makeVariants: variants.headlines needs at least one alternative headline');
  const {variants: _v, ...base} = spec;
  const crop = spec.variants?.crops?.[0] ?? nextCrop(spec.face?.crop);
  const accent = spec.variants?.accents?.[0];
  const c: ThumbSpec = {...base, ...(spec.face ? {face: {...spec.face, crop}} : {}), ...(accent ? {accent} : {})};
  const changedC = [...(spec.face ? ['crop'] : []), ...(accent ? ['accent'] : [])];
  return [
    {id: 'a', changed: [], spec: base},
    {id: 'b', changed: ['headline'], spec: {...base, headline: alt}},
    {id: 'c', changed: changedC, spec: c},
  ];
};
/** Problems with a variant set: every version must differ from every other. */
export const variantProblems = (vs: ThumbVariant[]): string[] => {
  const out: string[] = [];
  for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++) if (fp(vs[i]!.spec) === fp(vs[j]!.spec)) out.push(`variants ${vs[i]!.id} and ${vs[j]!.id} look identical (nothing differs)`);
  return out;
};

const rgbDist = (a?: string, b?: string) => { if (!a || !b) return a === b ? 0 : 255; const x = parseColor(a).rgb, y = parseColor(b).rgb; return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
export interface Similarity {score: number; reasons: string[]}
/** 0..1 similarity of two thumbnails: layout 0.4, accent 0.3, face crop 0.3. Pure. */
export const similarity = (a: ThumbSpec, b: ThumbSpec): Similarity => {
  const reasons: string[] = []; let score = 0;
  if (a.layout === b.layout) { score += 0.4; reasons.push('layout'); }
  if (rgbDist(a.accent, b.accent) < 48) { score += 0.3; reasons.push('accent'); }
  if ((a.face?.crop ?? 'none') === (b.face?.crop ?? 'none')) { score += 0.3; reasons.push('face crop'); }
  return {score: Math.round(score * 100) / 100, reasons};
};
export interface SeriesFinding {a: string; b: string; score: number; reasons: string[]; level: Level}
/** Warn when two of the last `window` thumbnails (oldest first) are too similar (default score >= 0.7). Errors with strict. */
export const seriesGuard = (recent: ThumbSpec[], opts: {threshold?: number; window?: number; strict?: boolean} = {}): SeriesFinding[] => {
  const {threshold = 0.7, window = 3, strict = false} = opts; const last = recent.slice(-window); const out: SeriesFinding[] = [];
  for (let i = 0; i < last.length; i++) for (let j = i + 1; j < last.length; j++) {
    const s = similarity(last[i]!, last[j]!);
    if (s.score >= threshold) out.push({a: last[i]!.id ?? `#${i}`, b: last[j]!.id ?? `#${j}`, score: s.score, reasons: s.reasons, level: strict ? 'error' : 'warn'});
  }
  return out;
};

export type Niche = 'finance' | 'data';
export interface Formula {id: string; template: string; niches: Niche[]; risky?: boolean}
export interface FormulaLibrary {version: number; formulas: Formula[]}
/** Phrases excluded from the library by default (clickbait that erodes trust). */
export const RISKY_PHRASES = ['THEY LIED', 'EXPOSED', 'SECRET TRICK', "IT'S OVER", 'BREAKING'] as const;
export const isRiskyTemplate = (t: string): boolean => RISKY_PHRASES.some((p) => t.toUpperCase().includes(p));
/** Fill [N] (a number) and [X] (a noun). */
export const fillFormula = (template: string, v: {N: string; X: string}): string => template.replace(/\[N\]/g, v.N).replace(/\[X\]/g, v.X);
/** Formulas for a niche; risky ones (flagged or matching RISKY_PHRASES) only with includeRisky. */
export const formulasFor = (lib: FormulaLibrary, niche: Niche, opts: {includeRisky?: boolean} = {}): Formula[] =>
  lib.formulas.filter((f) => f.niches.includes(niche) && (opts.includeRisky || (!f.risky && !isRiskyTemplate(f.template))));

/** Hairline outline for a transparent PNG cutout: four 1-step drop-shadows (no blur), so the edge stays crisp. */
export const outlineFilter = (color: string, px = 2): string => [[px, 0], [-px, 0], [0, px], [0, -px]].map(([x, y]) => `drop-shadow(${x}px ${y}px 0 ${color})`).join(' ');
/** Scale and anchor for a crop inside the face box: tight zooms in on the face, wide shows shoulders. */
export const cropStyle = (crop: FaceCrop): {scale: number; originY: number} => ({tight: {scale: 1.3, originY: 25}, medium: {scale: 1, originY: 50}, wide: {scale: 0.8, originY: 60}})[crop];

/**
 * Theme with a per-thumbnail accent: accent fill as given, accentText darkened/lightened until it reads on the background (4.6:1),
 * onAccent black or white, whichever is stronger on the accent. Same derivation as channelTheme. Pure.
 */
export const withAccent = (theme: Theme, accent?: string): Theme => {
  if (!accent) return theme;
  const a = parseColor(accent).rgb as RGB; const bg = parseColor(theme.colors.background.base).rgb as RGB;
  const black: RGB = [0, 0, 0]; const white: RGB = [255, 255, 255];
  return {...theme, colors: {...theme.colors, accent: rgbToHex(a), accentText: rgbToHex(ensureContrast(a, bg, 4.6)), onAccent: rgbToHex(ratio(black, a) >= ratio(white, a) ? black : white)}};
};
