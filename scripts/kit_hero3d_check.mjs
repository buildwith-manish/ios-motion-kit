#!/usr/bin/env node
/**
 * Blank / single-colour frame check for Hero3D renders.   node scripts/kit_hero3d_check.mjs <png...>
 * Pure part: `isBlankFrame(bytes, channels, minStd)` (luma std-dev over pixels). PNGs are decoded to 96x54 rgb24 with ffmpeg.
 */
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

export const lumaStd = (bytes, channels = 3) => {
  const n = Math.floor(bytes.length / channels);
  if (n === 0) return 0;
  let sum = 0, sum2 = 0;
  for (let i = 0; i < n; i++) {
    const o = i * channels;
    const y = channels >= 3 ? 0.299 * bytes[o] + 0.587 * bytes[o + 1] + 0.114 * bytes[o + 2] : bytes[o];
    sum += y; sum2 += y * y;
  }
  const mean = sum / n;
  return Math.sqrt(Math.max(0, sum2 / n - mean * mean));
};
export const isBlankFrame = (bytes, channels = 3, minStd = 1.5) => lumaStd(bytes, channels) < minStd;

export const checkPng = (file, minStd = 1.5) => {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', 'scale=96:54', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], {maxBuffer: 1 << 24});
  if (r.status !== 0) return {file, ok: false, std: 0, error: String(r.stderr).slice(0, 200)};
  const std = lumaStd(r.stdout, 3);
  return {file, ok: std >= minStd, std: Number(std.toFixed(2))};
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const bad = process.argv.slice(2).map((f) => checkPng(f)).filter((x) => !x.ok);
  for (const b of bad) console.log(`::error::blank or single-colour frame: ${b.file} (std ${b.std}) ${b.error ?? ''}`);
  process.exit(bad.length ? 1 : 0);
}
