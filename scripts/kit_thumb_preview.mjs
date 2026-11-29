// Review previews for thumbnails: area-average downscale to 168 px wide and a grayscale copy (the squint test). Pure, uses pngjs only.
import {PNG} from 'pngjs';
import {readFileSync, writeFileSync} from 'node:fs';

/** Area-average resize of a PNG to `width` px wide (aspect kept). Returns a new PNG. */
export const downscale = (src, width = 168) => {
  const height = Math.max(1, Math.round((src.height * width) / src.width));
  const out = new PNG({width, height});
  const sx = src.width / width, sy = src.height / height;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const x0 = Math.floor(x * sx), x1 = Math.max(x0 + 1, Math.ceil((x + 1) * sx)), y0 = Math.floor(y * sy), y1 = Math.max(y0 + 1, Math.ceil((y + 1) * sy));
    let r = 0, g = 0, b = 0, a = 0, n = 0;
    for (let yy = y0; yy < y1 && yy < src.height; yy++) for (let xx = x0; xx < x1 && xx < src.width; xx++) { const i = (yy * src.width + xx) * 4; r += src.data[i]; g += src.data[i + 1]; b += src.data[i + 2]; a += src.data[i + 3]; n++; }
    const o = (y * width + x) * 4; out.data[o] = Math.round(r / n); out.data[o + 1] = Math.round(g / n); out.data[o + 2] = Math.round(b / n); out.data[o + 3] = Math.round(a / n);
  }
  return out;
};

/** Rec. 709 luma grayscale copy. */
export const grayscale = (src) => {
  const out = new PNG({width: src.width, height: src.height});
  for (let i = 0; i < src.data.length; i += 4) { const l = Math.round(0.2126 * src.data[i] + 0.7152 * src.data[i + 1] + 0.0722 * src.data[i + 2]); out.data[i] = out.data[i + 1] = out.data[i + 2] = l; out.data[i + 3] = src.data[i + 3]; }
  return out;
};

/** Writes `<base>-168.png` and `<base>-168-gray.png` next to a rendered thumbnail; returns both paths. */
export const writePreviews = (file, width = 168) => {
  const base = file.replace(/\.png$/i, '');
  const small = downscale(PNG.sync.read(readFileSync(file)), width);
  const a = `${base}-${width}.png`, b = `${base}-${width}-gray.png`;
  writeFileSync(a, PNG.sync.write(small)); writeFileSync(b, PNG.sync.write(grayscale(small)));
  return [a, b];
};
