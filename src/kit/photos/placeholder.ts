import type {Theme} from '../tokens';
import {rgba} from '../tokens/color';
import type {AssetKind} from './registry';

/** Deterministic 0..1 values from a name (FNV-1a + LCG), so the same name always draws the same placeholder. */
export const nameSeed = (name: string, n: number): number[] => {
  let h = 2166136261;
  for (const ch of name) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const out: number[] = [];
  for (let i = 0; i < n; i++) { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; out.push(h / 4294967296); }
  return out;
};

const uri = (svg: string): string => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** Synthetic topic plate (1376x768 like the real ones): theme-token gradient with soft shapes. */
export const placeholderPlate = (name: string, theme: Theme): string => {
  const r = nameSeed(name, 12);
  const c = theme.colors;
  const blobs = [0, 1, 2, 3].map((i) => `<circle cx="${Math.round(r[i * 3] * 1376)}" cy="${Math.round(r[i * 3 + 1] * 768)}" r="${Math.round(160 + r[i * 3 + 2] * 240)}" fill="${rgba(i % 2 ? c.accent : c.background.lift, 0.55)}"/>`).join('');
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" width="1376" height="768" viewBox="0 0 1376 768"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.background.lift}"/><stop offset="1" stop-color="${c.background.deep}"/></linearGradient></defs><rect width="1376" height="768" fill="url(#g)"/>${blobs}</svg>`);
};

/** Synthetic object cutout (1024x1024, transparent corners): a rounded body and a lid in accent tones. */
export const placeholderObject = (name: string, theme: Theme): string => {
  const r = nameSeed(name, 4);
  const c = theme.colors;
  const w = Math.round(520 + r[0] * 260), h = Math.round(480 + r[1] * 240);
  const x = Math.round((1024 - w) / 2), y = Math.round(1024 - h - 150);
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.round(60 + r[2] * 80)}" fill="${c.accent}"/><rect x="${x + 40}" y="${y + 40}" width="${w - 80}" height="${Math.round(h * 0.3)}" rx="40" fill="${rgba(c.onAccent, 0.35)}"/></svg>`);
};

export const placeholderFor = (kind: AssetKind, name: string, theme: Theme): string => (kind === 'plate' ? placeholderPlate(name, theme) : placeholderObject(name, theme));
