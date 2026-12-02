// PNG reading and writing and the side-by-side report image of the loop check. Node built-ins only (node:zlib): pngjs is a devDependency of the kit and is not
// in a video repo's package.json, so the check cannot rely on it. Standalone: nothing from src/kit.
// Images are {width, height, data} with data = RGBA bytes.
import {deflateSync, inflateSync} from 'node:zlib';

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
const crc32 = (buf) => { let c = 0xffffffff; for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

const SAMPLES = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}; // samples per pixel by colour type

/**
 * Decode a PNG into {width, height, data (RGBA, 8 bit)}. Supported: colour types grey, RGB, palette, grey+alpha, RGBA at 1, 2, 4, 8 and 16 bits, not interlaced.
 * Anything else (interlaced, a broken file) throws an Error that says what is wrong. Chunk CRCs are checked.
 */
export const decodePng = (input) => {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  if (buf.length < 8 || !buf.subarray(0, 8).equals(SIGNATURE)) throw new Error('not a PNG file (bad signature)');
  let pos = 8;
  let ihdr = null;
  let palette = null;
  let trns = null;
  const idat = [];
  let ended = false;
  while (pos + 8 <= buf.length && !ended) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('latin1', pos + 4, pos + 8);
    const end = pos + 8 + len;
    if (end + 4 > buf.length) throw new Error(`PNG is truncated inside the ${type} chunk`);
    const data = buf.subarray(pos + 8, end);
    if (crc32(buf.subarray(pos + 4, end)) !== buf.readUInt32BE(end)) throw new Error(`PNG chunk ${type} has a bad checksum (file damaged)`);
    if (type === 'IHDR') ihdr = {width: data.readUInt32BE(0), height: data.readUInt32BE(4), bitDepth: data[8], colorType: data[9], compression: data[10], filter: data[11], interlace: data[12]};
    else if (type === 'PLTE') palette = data;
    else if (type === 'tRNS') trns = data;
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') ended = true;
    pos = end + 4;
  }
  if (!ended && pos < buf.length) throw new Error('PNG is truncated (an incomplete chunk at the end)');
  if (!ihdr) throw new Error('PNG has no IHDR chunk');
  if (!idat.length) throw new Error('PNG has no image data');
  const {width, height, bitDepth, colorType} = ihdr;
  if (!width || !height) throw new Error(`PNG has an invalid size ${width}x${height}`);
  if (ihdr.compression !== 0 || ihdr.filter !== 0) throw new Error('PNG uses an unknown compression or filter method');
  if (ihdr.interlace !== 0) throw new Error('interlaced PNG files are not supported (Remotion writes non-interlaced files)');
  const spp = SAMPLES[colorType];
  if (!spp) throw new Error(`PNG has an unknown colour type ${colorType}`);
  if (![1, 2, 4, 8, 16].includes(bitDepth)) throw new Error(`PNG has an unsupported bit depth ${bitDepth}`);
  if (colorType === 3 && !palette) throw new Error('palette PNG without a PLTE chunk');
  const bitsPerPixel = spp * bitDepth;
  const bpp = Math.max(1, bitsPerPixel >> 3);
  const rowBytes = Math.ceil((width * bitsPerPixel) / 8);
  let raw;
  try { raw = inflateSync(Buffer.concat(idat)); } catch (e) { throw new Error(`PNG image data cannot be decompressed: ${e.message}`); }
  if (raw.length < height * (rowBytes + 1)) throw new Error(`PNG image data is too short (${raw.length} bytes, expected ${height * (rowBytes + 1)})`);

  // undo the row filters in place
  const pix = Buffer.alloc(height * rowBytes);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (rowBytes + 1)];
    const src = y * (rowBytes + 1) + 1;
    const dst = y * rowBytes;
    const up = y > 0 ? dst - rowBytes : -1;
    if (f > 4) throw new Error(`PNG row ${y} has an unknown filter type ${f}`);
    for (let i = 0; i < rowBytes; i++) {
      const x = raw[src + i];
      const a = i >= bpp ? pix[dst + i - bpp] : 0;
      const b = up >= 0 ? pix[up + i] : 0;
      const c = up >= 0 && i >= bpp ? pix[up + i - bpp] : 0;
      let v;
      if (f === 0) v = x;
      else if (f === 1) v = x + a;
      else if (f === 2) v = x + b;
      else if (f === 3) v = x + ((a + b) >> 1);
      else { const p = a + b - c; const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); }
      pix[dst + i] = v & 0xff;
    }
  }

  // to RGBA, 8 bit
  const out = new Uint8Array(width * height * 4);
  if (bitDepth === 8 && colorType === 6) { out.set(pix); return {width, height, data: out}; }
  const maxv = (1 << Math.min(bitDepth, 8)) - 1;
  const read = (row, i) => { // i-th sample of a row as 0..255 (or the raw index for palette images)
    if (bitDepth === 8) return pix[row + i];
    if (bitDepth === 16) return pix[row + i * 2]; // high byte
    const bit = i * bitDepth;
    const v = (pix[row + (bit >> 3)] >> (8 - bitDepth - (bit & 7))) & maxv;
    return colorType === 3 ? v : Math.round((v * 255) / maxv);
  };
  for (let y = 0; y < height; y++) {
    const row = y * rowBytes;
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      if (colorType === 6) { for (let c = 0; c < 4; c++) out[o + c] = read(row, x * 4 + c); }
      else if (colorType === 2) { out[o] = read(row, x * 3); out[o + 1] = read(row, x * 3 + 1); out[o + 2] = read(row, x * 3 + 2); out[o + 3] = 255; }
      else if (colorType === 0) { const g = read(row, x); out[o] = out[o + 1] = out[o + 2] = g; out[o + 3] = 255; }
      else if (colorType === 4) { const g = read(row, x * 2); out[o] = out[o + 1] = out[o + 2] = g; out[o + 3] = read(row, x * 2 + 1); }
      else { const idx = read(row, x); if (idx * 3 + 2 >= palette.length) throw new Error(`PNG palette index ${idx} is outside the palette`); out[o] = palette[idx * 3]; out[o + 1] = palette[idx * 3 + 1]; out[o + 2] = palette[idx * 3 + 2]; out[o + 3] = trns && idx < trns.length ? trns[idx] : 255; }
    }
  }
  return {width, height, data: out};
};

const chunk = (type, data) => {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'latin1');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
};

/** Encode {width, height, data (RGBA)} as an 8-bit RGBA PNG. */
export const encodePng = ({width, height, data}) => {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new RangeError(`invalid image size ${width}x${height}`);
  if (!data || data.length !== width * height * 4) throw new RangeError(`image data has ${data?.length ?? 0} bytes, expected ${width * height * 4}`);
  const stride = width * 4;
  const raw = Buffer.alloc(height * (stride + 1)); // filter byte 0 (none) in front of every row
  for (let y = 0; y < height; y++) Buffer.from(data.buffer, data.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8 bit, RGBA
  return Buffer.concat([SIGNATURE, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, {level: 6})), chunk('IEND', Buffer.alloc(0))]);
};

// ---------------------------------------------------------------- report image: first | last | difference

export const OUTLINE = [255, 214, 0, 255]; // regions that differ
export const DIFF_COLOR = [255, 45, 85, 255]; // differing pixels in the difference panel
const BACKGROUND = [18, 18, 22, 255];

const newImage = (width, height, rgba = BACKGROUND) => {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) data.set(rgba, i * 4);
  return {width, height, data};
};

/** Average the image down by an integer factor (a block of f x f pixels becomes one pixel). */
export const downscale = (img, f) => {
  if (!Number.isInteger(f) || f < 1) throw new RangeError(`factor must be an integer >= 1 (got ${f})`);
  if (f === 1) return img;
  const w = Math.ceil(img.width / f), h = Math.ceil(img.height / f);
  const out = new Uint8Array(w * h * 4);
  for (let by = 0; by < h; by++) {
    for (let bx = 0; bx < w; bx++) {
      const sum = [0, 0, 0, 0];
      let n = 0;
      for (let y = by * f; y < Math.min(img.height, (by + 1) * f); y++) for (let x = bx * f; x < Math.min(img.width, (bx + 1) * f); x++) { const p = (y * img.width + x) * 4; for (let c = 0; c < 4; c++) sum[c] += img.data[p + c]; n++; }
      for (let c = 0; c < 4; c++) out[(by * w + bx) * 4 + c] = Math.round(sum[c] / n);
    }
  }
  return {width: w, height: h, data: out};
};

/** The difference panel: the first frame dimmed to grey, every block (factor x factor pixels) that holds a differing pixel painted DIFF_COLOR. Same rule as compareFrames. */
export const diffPanel = (a, b, {threshold = 8, factor = 1} = {}) => {
  const w = Math.ceil(a.width / factor), h = Math.ceil(a.height / factor);
  const out = new Uint8Array(w * h * 4);
  for (let by = 0; by < h; by++) {
    for (let bx = 0; bx < w; bx++) {
      let differs = false;
      let lum = 0, n = 0;
      for (let y = by * factor; y < Math.min(a.height, (by + 1) * factor); y++) {
        for (let x = bx * factor; x < Math.min(a.width, (bx + 1) * factor); x++) {
          const p = (y * a.width + x) * 4;
          lum += (a.data[p] * 0.299 + a.data[p + 1] * 0.587 + a.data[p + 2] * 0.114); n++;
          for (let c = 0; c < 4 && !differs; c++) if (Math.abs(a.data[p + c] - b.data[p + c]) > threshold) differs = true;
        }
      }
      const o = (by * w + bx) * 4;
      if (differs) out.set(DIFF_COLOR, o);
      else { const g = Math.round(18 + (lum / n) * 0.35); out[o] = out[o + 1] = out[o + 2] = g; out[o + 3] = 255; }
    }
  }
  return {width: w, height: h, data: out};
};

/** Draw a rectangle outline around each region ({x, y, width, height} in full-size pixels) on an image shown at 1/factor size. Returns a new image. */
export const outlineRegions = (img, regions, {factor = 1, color = OUTLINE, thickness = 2} = {}) => {
  const out = {width: img.width, height: img.height, data: new Uint8Array(img.data)};
  const px = (x, y) => { if (x >= 0 && y >= 0 && x < out.width && y < out.height) out.data.set(color, (y * out.width + x) * 4); };
  for (const r of regions) {
    const x0 = Math.floor(r.x / factor), y0 = Math.floor(r.y / factor);
    const x1 = Math.max(x0, Math.ceil((r.x + r.width) / factor) - 1), y1 = Math.max(y0, Math.ceil((r.y + r.height) / factor) - 1);
    for (let t = 0; t < thickness; t++) {
      for (let x = x0; x <= x1; x++) { px(x, y0 + t); px(x, y1 - t); }
      for (let y = y0; y <= y1; y++) { px(x0 + t, y); px(x1 - t, y); }
    }
  }
  return out;
};

// 5 x 7 glyphs for the panel labels (only the letters the labels use)
const GLYPHS = {
  F: ['11111', '10000', '11110', '10000', '10000', '10000', '10000'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
};
const drawText = (img, text, x0, y0, scale, rgba = [235, 235, 240, 255]) => {
  let x = x0;
  for (const ch of text.toUpperCase()) {
    const g = GLYPHS[ch];
    if (g) for (let gy = 0; gy < 7; gy++) for (let gx = 0; gx < 5; gx++) if (g[gy][gx] === '1') for (let sy = 0; sy < scale; sy++) for (let sx = 0; sx < scale; sx++) img.data.set(rgba, ((y0 + gy * scale + sy) * img.width + x + gx * scale + sx) * 4);
    x += 6 * scale;
  }
};

/** Lay panels [{img, label}] side by side with a label strip on top. Labels use the letters F I R S T L A D only (FIRST, LAST, DIFF). */
export const composeRow = (panels, {gap = 8, labelScale = 3} = {}) => {
  if (!panels.length) throw new RangeError('no panels');
  const header = 7 * labelScale + 2 * 6;
  const width = panels.reduce((s, p) => s + p.img.width, 0) + gap * (panels.length - 1);
  const height = header + Math.max(...panels.map((p) => p.img.height));
  const out = newImage(width, height);
  let x = 0;
  for (const p of panels) {
    for (let y = 0; y < p.img.height; y++) Buffer.from(out.data.buffer, (( header + y) * width + x) * 4, p.img.width * 4).set(Buffer.from(p.img.data.buffer, p.img.data.byteOffset + y * p.img.width * 4, p.img.width * 4));
    if (p.label) drawText(out, p.label, x + 6, 6, labelScale);
    x += p.img.width + gap;
  }
  return out;
};
