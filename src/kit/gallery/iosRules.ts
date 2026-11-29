/** `kit:ios-check` rules (pure). Source rules read file text, DOM rules read what the browser reports for one rendered scene. */
export const IOS_FAMILIES = ['Inter', 'Inter Display', 'Nunito'] as const;
export const IOS_WEIGHT_MIN = 400;
export const IOS_WEIGHT_MAX = 700;
export const IOS_RULES = ['fonts', 'weights', 'tabular', 'hairline', 'glow', 'accent'] as const;
export type IosRule = (typeof IOS_RULES)[number];

export interface IosFinding {
  rule: string;
  file: string;
  line?: number;
  message: string;
}

const stripComments = (src: string): string => src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|\s)\/\/.*$/gm, '$1');

interface SourceRule {rule: string; re: RegExp; message: (m: RegExpExecArray) => string; skip?: (m: RegExpExecArray) => boolean}
const FONT_OK = new RegExp(`^(?:${IOS_FAMILIES.join('|')})$`);
const SOURCE_RULES: SourceRule[] = [
  {rule: 'fonts', re: /fontFamily\s*:\s*(['"`])([^'"`]*)\1/g, skip: (m) => { const f = m[2].split(',')[0].trim().replace(/["']/g, ''); return f === '' || f === 'inherit' || f.startsWith('var(') || FONT_OK.test(f); }, message: (m) => `font family "${m[2].split(',')[0].trim()}": only Inter, Inter Display and Nunito`},
  {rule: 'fonts', re: /(?<!sans-)\bserif\b|\bmonospace\b|\bCourier\b|\bGeorgia\b|\bTimes New Roman\b|\bMenlo\b|\bConsolas\b/g, message: (m) => `"${m[0]}": no serif, mono or retro faces`},
  {rule: 'weights', re: /fontWeight\s*:\s*(?:(\d{3,4})|['"`](\d{3,4}|extra\w*|black|heavy|ultra\w*)['"`])/gi, skip: (m) => { const n = Number(m[1] ?? m[2]); return Number.isFinite(n) && n >= IOS_WEIGHT_MIN && n <= IOS_WEIGHT_MAX; }, message: (m) => `font weight ${m[1] ?? m[2]}: iOS weights are 400-700 (semibold max for headlines)`},
  {rule: 'easing', re: /Easing\.linear\b|\bease\s*:\s*['"`]linear['"`]|\beasing\s*:\s*['"`]linear['"`]|(?:transition|animation)[^;\n]*\blinear\b|timing-function\s*:\s*linear/g, message: () => 'linear easing: use the kit springs'},
  {rule: 'effects', re: /\bconfetti\b|\bglow\b/gi, message: (m) => `"${m[0]}": no glow or confetti`},
  {rule: 'apple', re: /\bSF Pro\b|\bSF Symbols?\b|\bSFPro\b|\bSF Mono\b|BlinkMacSystemFont|-apple-system|\uF8FF|apple[-_ ]?logo/gi, message: (m) => `"${m[0]}": no Apple assets, fonts or symbols`},
  {rule: 'radius', re: /borderRadius\s*:\s*(\d+(?:\.\d+)?)\s*[,}]/g, message: (m) => `borderRadius ${m[1]}: card radii come from theme.radius (continuous corners via Glass)`},
  {rule: 'hairline', re: /\bborder(?:Top|Right|Bottom|Left)?Width\s*:\s*([3-9]|\d{2,})\s*[,}]/g, message: (m) => `border width ${m[1]}: edges are hairlines`},
];

/** Findings of one source file. A line containing `lint-allow` is skipped (same marker as the token lint). */
export const iosSourceFindings = (src: string, file: string): IosFinding[] => {
  const raw = src.split('\n');
  const out: IosFinding[] = [];
  stripComments(src).split('\n').forEach((line, i) => {
    if (raw[i].includes('lint-allow')) return;
    for (const r of SOURCE_RULES) {
      r.re.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = r.re.exec(line))) {
        if (!r.skip?.(m)) out.push({rule: r.rule, file, line: i + 1, message: r.message(m)});
        if (m[0] === '') r.re.lastIndex++;
      }
    }
  });
  return out;
};

/** File names that look like Apple assets (logos, SF Pro, SF Symbols). */
export const appleAssetNames = (names: readonly string[]): string[] => names.filter((n) => /sf[-_ ]?pro|sf[-_ ]?symbols?|sf[-_ ]?mono|apple[-_ ]?logo|san[-_ ]?francisco[-_ ]?(?:font|display|text)/i.test(n));

/** [r, g, b, a] of #hex or rgb()/rgba() strings; undefined for anything else. */
export const parseCssColor = (s: string): [number, number, number, number] | undefined => {
  const t = s.trim();
  const hex = /^#([0-9a-f]{3,8})$/i.exec(t);
  if (hex) {
    let h = hex[1];
    if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join('');
    if (h.length !== 6 && h.length !== 8) return undefined;
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1];
  }
  const fn = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/i.exec(t);
  if (!fn) return undefined;
  const a = fn[4] === undefined ? 1 : fn[4].endsWith('%') ? parseFloat(fn[4]) / 100 : Number(fn[4]);
  return [Number(fn[1]), Number(fn[2]), Number(fn[3]), a];
};

/** True for a clearly coloured value (not grey, white or black). */
export const isChromatic = (c: readonly number[]): boolean => {
  const [r, g, b] = [c[0] / 255, c[1] / 255, c[2] / 255];
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (d === 0) return false;
  const s = d / (1 - Math.abs(2 * l - 1));
  return s >= 0.35 && l > 0.12 && l < 0.92;
};

const dist = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Hue in degrees (0-360) of an rgb colour. */
export const hueOf = (c: readonly number[]): number => {
  const [r, g, b] = [c[0] / 255, c[1] / 255, c[2] / 255];
  const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
  if (d === 0) return 0;
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};
const hueGap = (a: number, b: number): number => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
/** Max hue difference for "the same accent": tints and shades of the accent (light text on glass) count as the accent. */
export const ACCENT_HUE_TOLERANCE = 25;
/** True when `c` is the same colour family as one of the allowed colours (same hue for coloured ones, near-identical for neutral ones). */
export const matchesAllowed = (c: readonly number[], allowed: readonly (readonly number[])[]): boolean =>
  allowed.some((a) => (isChromatic(a) ? hueGap(hueOf(a), hueOf(c)) <= ACCENT_HUE_TOLERANCE : dist(a, c) <= 48));

/** What the browser reports for one rendered scene (collected by scripts/kit_ios_check.mjs). */
export interface IosDomState {
  used: {family: string; weight: string; count: number; sample: string}[];
  numbers: {text: string; tabular: boolean}[];
  borders: {width: number; sample: string}[];
  glows: {sample: string}[];
  /** Colours of text on screen (css colour strings). */
  textColors: {color: string; count: number; sample: string}[];
}
export interface IosDomContext {
  /** Largest border width, in px, that still counts as a hairline at this canvas size. */
  hairlineMax: number;
  /** The scene's single accent plus the semantic gain/loss colours (css colours). */
  allowedColors: readonly string[];
}
export interface IosDomFinding {rule: IosRule; message: string}

export const iosDomFindings = (s: IosDomState, ctx: IosDomContext): IosDomFinding[] => {
  const out: IosDomFinding[] = [];
  for (const u of s.used) {
    if (!(IOS_FAMILIES as readonly string[]).includes(u.family)) out.push({rule: 'fonts', message: `${u.count} text element(s) in "${u.family}" (e.g. "${u.sample}")`});
    const w = Number(u.weight);
    if (!(w >= IOS_WEIGHT_MIN && w <= IOS_WEIGHT_MAX)) out.push({rule: 'weights', message: `${u.count} text element(s) at weight ${u.weight} (e.g. "${u.sample}")`});
  }
  for (const n of s.numbers) if (!n.tabular) out.push({rule: 'tabular', message: `number "${n.text}" is not set in tabular figures`});
  for (const b of s.borders) if (b.width > ctx.hairlineMax) out.push({rule: 'hairline', message: `${b.width}px border (max ${ctx.hairlineMax}px) on "${b.sample}"`});
  for (const g of s.glows) out.push({rule: 'glow', message: `glow shadow on "${g.sample}"`});
  const allowed = ctx.allowedColors.map(parseCssColor).filter((c): c is [number, number, number, number] => !!c);
  for (const t of s.textColors) {
    const c = parseCssColor(t.color);
    if (!c || c[3] < 0.05 || !isChromatic(c)) continue;
    if (!matchesAllowed(c, allowed)) out.push({rule: 'accent', message: `${t.count} text element(s) in ${t.color}, which is not a tint of the accent or gain/loss colour (e.g. "${t.sample}")`});
  }
  return out;
};

/** One accent per scene: a scene may set at most one distinct `accent*` value (counting the project's own accent override). */
export const sceneAccentFindings = (project: unknown, file: string): IosFinding[] => {
  const out: IosFinding[] = [];
  if (typeof project !== 'object' || project === null) return out;
  const p = project as Record<string, unknown>;
  const look = p.look as Record<string, unknown> | string | undefined;
  const overrides = typeof look === 'object' && look !== null ? (look.overrides as Record<string, unknown> | undefined) : undefined;
  const base = typeof overrides?.accent === 'string' ? [overrides.accent] : [];
  const scenes = Array.isArray(p.scenes) ? p.scenes : [];
  scenes.forEach((s, i) => {
    if (typeof s !== 'object' || s === null) return;
    const sc = s as Record<string, unknown>;
    const bags = [sc, typeof sc.props === 'object' && sc.props !== null ? (sc.props as Record<string, unknown>) : {}];
    const accents = new Set<string>(base);
    for (const bag of bags) for (const [k, v] of Object.entries(bag)) if (/^accent/i.test(k) && typeof v === 'string') accents.add(v);
    if (accents.size > 1) out.push({rule: 'accent', file: `${file}: scenes[${i}]`, message: `${accents.size} accents (${[...accents].join(', ')}): one accent per scene`});
  });
  return out;
};

export interface IosSceneRow {scene: string; label: string; failed: Partial<Record<IosRule, string[]>>}

/** Markdown table, one row per scene: a mark per rule, PASS/FAIL, and the first finding of a failed scene. */
export const iosTable = (rows: readonly IosSceneRow[]): string => {
  const head = `| scene | ${IOS_RULES.join(' | ')} | result |\n|${' --- |'.repeat(IOS_RULES.length + 2)}`;
  const body = rows.map((r) => {
    const cells = IOS_RULES.map((k) => (r.failed[k]?.length ? 'FAIL' : 'ok'));
    const bad = IOS_RULES.filter((k) => r.failed[k]?.length);
    return `| ${r.scene} | ${cells.join(' | ')} | ${bad.length ? 'FAIL' : 'PASS'} |`;
  });
  return [head, ...body].join('\n');
};
