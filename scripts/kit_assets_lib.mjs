// Shared helpers for kit:fetch-assets / kit:assets-check: zip reading (no dependencies), PNG alpha scan, image sizes.
import {inflateRawSync, inflateSync} from 'node:zlib';

/** Entries of a zip buffer: [{name, data}] (stored or deflate only). Rejects absolute paths and "..". */
export const readZip = (buf) => {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('not a zip file (no end-of-central-directory record)');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const out = [];
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('corrupt zip central directory');
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28), extraLen = buf.readUInt16LE(p + 30), commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    p += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith('/')) continue;
    if (name.startsWith('/') || name.split('/').includes('..') || name.includes('\\')) throw new Error(`unsafe path in zip: ${name}`);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + csize);
    if (method !== 0 && method !== 8) throw new Error(`unsupported zip compression ${method} for ${name}`);
    out.push({name, data: method === 0 ? Buffer.from(raw) : inflateRawSync(raw)});
  }
  return out;
};

/** {width, height, color, depth, chunks} of a PNG buffer. */
export const pngInfo = (buf) => {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
  return {width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), depth: buf[24], color: buf[25]};
};

/** Pixel size of a JPEG (start-of-frame marker). */
export const jpegSize = (buf) => {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) throw new Error('not a JPEG');
  for (let i = 2; i + 9 < buf.length && buf[i] === 0xff; i += 2 + buf.readUInt16BE(i + 2)) {
    if (buf[i + 1] >= 0xc0 && buf[i + 1] <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(buf[i + 1])) return {width: buf.readUInt16BE(i + 7), height: buf.readUInt16BE(i + 5)};
  }
  throw new Error('JPEG size not found');
};

/** Image size of a PNG or JPEG buffer. */
export const imageSize = (buf) => (buf[0] === 0x89 ? (({width, height}) => ({width, height}))(pngInfo(buf)) : jpegSize(buf));

/**
 * Alpha statistics of an 8-bit RGBA PNG: {hasAlpha, transparent (share of alpha 0), cornersClear}.
 * Throws for formats without an alpha channel (colour types other than 6 / 4 at 8 bit).
 */
export const pngAlphaStats = (buf) => {
  const {width, height, depth, color} = pngInfo(buf);
  if (depth !== 8 || (color !== 6 && color !== 4)) return {hasAlpha: false, transparent: 0, cornersClear: false};
  const bpp = color === 6 ? 4 : 2;
  const idat = [];
  for (let p = 8; p + 8 <= buf.length;) {
    const len = buf.readUInt32BE(p), type = buf.toString('latin1', p + 4, p + 8);
    if (type === 'IDAT') idat.push(buf.subarray(p + 8, p + 8 + len));
    if (type === 'IEND') break;
    p += 12 + len;
  }
  const data = inflateSync(Buffer.concat(idat));
  const stride = width * bpp;
  const prev = Buffer.alloc(stride), cur = Buffer.alloc(stride);
  let clear = 0, partial = 0, corners = 0;
  for (let y = 0; y < height; y++) {
    const f = data[y * (stride + 1)];
    const row = data.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let pred = 0;
      if (f === 1) pred = a; else if (f === 2) pred = b; else if (f === 3) pred = (a + b) >> 1;
      else if (f === 4) { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); pred = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      cur[i] = (row[i] + pred) & 255;
    }
    for (let x = 0; x < width; x++) {
      const alpha = cur[x * bpp + bpp - 1];
      if (alpha === 0) clear++; else if (alpha < 255) partial++;
      if ((y === 0 || y === height - 1) && (x === 0 || x === width - 1) && alpha === 0) corners++;
    }
    cur.copy(prev);
  }
  return {hasAlpha: clear + partial > 0, transparent: clear / (width * height), cornersClear: corners === 4};
};
