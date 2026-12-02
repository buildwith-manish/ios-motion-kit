// Pure functions of the loop check (scripts/loop_check.mjs). No file access, no imports, nothing from src/kit.
// Images are plain objects {width, height, data} with data = RGBA bytes (Uint8Array / Buffer), row by row; `channels` (default 4) may be 3 for RGB.
// Times are seconds.

export const DEFAULTS = Object.freeze({
  minPeriod: 0.5, // s: shorter loop periods are not suggested
  precision: 0.001, // s: durations are handled on a 1 ms grid so 14.999 or 0.1 * 3 do not break the divisor test
  pixelThreshold: 8, // per channel, 0..255: a pixel differs when a channel differs by MORE than this
  thresholdPercent: 0.5, // % of pixels that may differ before a loop counts as broken
  gridCols: 8, // coarse grid for the differing regions; rows follow the aspect ratio (square cells)
  cellMinPercent: 1, // a grid cell is a differing region when at least this % of its pixels differ
  minShare: 0.3, // a band (top, middle, bottom, left, right) is named when it holds at least this share of the differing pixels
});

const EPS = 1e-9;
const fix = (x) => Number(x.toFixed(6)); // strips float noise (0.30000000000000004 -> 0.3)

/**
 * Every loop period (seconds) that divides the duration evenly, shortest first, never shorter than `minPeriod`. The whole duration is always included.
 * The duration is rounded to a grid of `precision` (default 1 ms), so floating-point durations work: 14.999 -> only [14.999] (it is 53 x 283 ms), 15 -> [0.5, 0.6, ... 7.5, 15].
 * With `{fps}` the periods are whole frames of the clip (a clip of 450 frames at 30 fps: 18.75 frames is not a period).
 */
export const loopPeriods = (durationSeconds, minPeriod = DEFAULTS.minPeriod, {fps, precision = DEFAULTS.precision} = {}) => {
  if (typeof durationSeconds !== 'number' || !Number.isFinite(durationSeconds) || durationSeconds <= 0) throw new RangeError(`duration must be a number > 0 (got ${durationSeconds})`);
  if (typeof minPeriod !== 'number' || !Number.isFinite(minPeriod) || minPeriod <= 0) throw new RangeError(`minPeriod must be a number > 0 (got ${minPeriod})`);
  const out = [];
  if (fps !== undefined) {
    if (typeof fps !== 'number' || !Number.isFinite(fps) || fps <= 0) throw new RangeError(`fps must be a number > 0 (got ${fps})`);
    const frames = Math.round(durationSeconds * fps);
    if (frames < 1) throw new RangeError(`the duration ${durationSeconds} s is shorter than one frame at ${fps} fps`);
    const maxRepeats = Math.max(1, Math.min(frames, Math.floor(frames / fps / minPeriod + 1e-6)));
    for (let n = maxRepeats; n >= 1; n--) { // n = number of repeats; the period is frames / n frames long (n descending: shortest period first)
      if (frames % n !== 0) continue;
      const period = frames / n / fps;
      if (n === 1 || period + EPS >= minPeriod) out.push(fix(period)); // the whole clip is always a period
    }
    return out;
  }
  if (typeof precision !== 'number' || !Number.isFinite(precision) || precision <= 0) throw new RangeError(`precision must be a number > 0 (got ${precision})`);
  const units = Math.round(durationSeconds / precision);
  if (units < 1) throw new RangeError(`the duration ${durationSeconds} s is shorter than the precision ${precision} s`);
  const maxRepeats = Math.max(1, Math.min(units, Math.floor((units * precision) / minPeriod + 1e-6)));
  for (let n = maxRepeats; n >= 1; n--) { // n descending: shortest period first
    if (units % n !== 0) continue;
    const period = (units / n) * precision;
    if (n === 1 || period + EPS >= minPeriod) out.push(fix(period)); // the whole clip is always a period
  }
  return out;
};

/**
 * True when the clip is a whole number of `period`s long, give or take `tolerance` seconds (default 1 ms), so motion with that period ends where it started.
 * isLoopSafe(2.5, 15) true; isLoopSafe(2, 15) false; isLoopSafe(3, 14.999, 0.002) true.
 * Invalid input (period or duration not a positive number) is simply not loop-safe; a negative tolerance is a usage error.
 */
export const isLoopSafe = (period, duration, tolerance = DEFAULTS.precision) => {
  if (typeof tolerance !== 'number' || !Number.isFinite(tolerance) || tolerance < 0) throw new RangeError(`tolerance must be a number >= 0 (got ${tolerance})`);
  const ok = (x) => typeof x === 'number' && Number.isFinite(x) && x > 0;
  if (!ok(period) || !ok(duration)) return false;
  const repeats = Math.round(duration / period);
  if (repeats < 1) return false;
  return Math.abs(duration - repeats * period) <= tolerance + EPS;
};

const checkImage = (img, name) => {
  if (!img || !Number.isInteger(img.width) || !Number.isInteger(img.height) || img.width < 1 || img.height < 1) throw new TypeError(`${name} must be {width, height, data} with positive integer sizes`);
  const channels = img.channels ?? 4;
  if (channels !== 3 && channels !== 4) throw new TypeError(`${name}.channels must be 3 or 4 (got ${channels})`);
  if (!img.data || img.data.length !== img.width * img.height * channels) throw new RangeError(`${name}.data has ${img.data?.length ?? 0} bytes, expected ${img.width * img.height * channels} (${img.width}x${img.height}, ${channels} channels)`);
  return channels;
};

/** Index of each pixel column/row in a grid of `cells` cells over `size` pixels. */
const cellIndex = (size, cells) => {
  const idx = new Uint16Array(size);
  for (let i = 0; i < size; i++) idx[i] = Math.min(cells - 1, Math.floor((i * cells) / size));
  return idx;
};

/**
 * Compare two images of the same size.
 * A pixel differs when ANY channel differs by more than `threshold` (0..255, default 8; a difference equal to the threshold does not count).
 * Returns {width, height, totalPixels, diffPixels, diffPercent, maxDelta, bounds, grid: {cols, rows}, regions, bands}:
 *  - diffPercent: percentage of differing pixels (not rounded)
 *  - regions: the cells of a coarse grid (gridCols wide, gridRows high; rows follow the aspect ratio) in which at least `cellMinPercent` % of the pixels differ,
 *    as {col, row, x, y, width, height, diffPixels, percent}, biggest first. When something differs but no cell reaches that, the worst cell is returned, so a failure always names a place.
 *  - bands: share (0..1) of the differing pixels in the top, middle and bottom third and in the left, center and right third; feed it to regionNames().
 *  - bounds: bounding box {x0, y0, x1, y1} of all differing pixels (x1, y1 inclusive) or null.
 */
export const compareFrames = (imageA, imageB, {threshold = DEFAULTS.pixelThreshold, gridCols = DEFAULTS.gridCols, gridRows, cellMinPercent = DEFAULTS.cellMinPercent} = {}) => {
  const ca = checkImage(imageA, 'imageA');
  const cb = checkImage(imageB, 'imageB');
  if (imageA.width !== imageB.width || imageA.height !== imageB.height) throw new RangeError(`the frames have different sizes: ${imageA.width}x${imageA.height} and ${imageB.width}x${imageB.height}`);
  if (ca !== cb) throw new RangeError(`the frames have different channel counts: ${ca} and ${cb}`);
  if (typeof threshold !== 'number' || !Number.isFinite(threshold) || threshold < 0 || threshold > 255) throw new RangeError(`threshold must be a number from 0 to 255 (got ${threshold})`);
  const {width, height} = imageA;
  const cols = Math.max(1, Math.min(width, Math.floor(gridCols)));
  const rows = Math.max(1, Math.min(height, Math.floor(gridRows ?? Math.round((cols * height) / width))));
  if (!(cols >= 1) || !(rows >= 1)) throw new RangeError('the grid needs at least 1 column and 1 row');
  const colOf = cellIndex(width, cols);
  const rowOf = cellIndex(height, rows);
  const cellCount = new Uint32Array(cols * rows);
  const third = (i, size) => Math.min(2, Math.floor((i * 3) / size));
  const vert = [0, 0, 0];
  const horiz = [0, 0, 0];
  const a = imageA.data;
  const b = imageB.data;
  let diffPixels = 0;
  let maxDelta = 0;
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) {
    const rowBase = y * width;
    const r = rowOf[y] * cols;
    const ty = third(y, height);
    for (let x = 0; x < width; x++) {
      const p = (rowBase + x) * ca;
      let d = 0;
      for (let c = 0; c < ca; c++) { const v = a[p + c] - b[p + c]; const av = v < 0 ? -v : v; if (av > d) d = av; }
      if (d > maxDelta) maxDelta = d;
      if (d <= threshold) continue;
      diffPixels++;
      cellCount[r + colOf[x]]++;
      vert[ty]++;
      horiz[third(x, width)]++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  const totalPixels = width * height;
  const share = (n) => (diffPixels ? n / diffPixels : 0);
  const cellBox = (col, row) => {
    // the same rule as cellIndex: pixel i is in cell floor(i * cells / size), so a cell starts at the first pixel i with i * cells / size >= its index (ceil)
    const xs = Math.ceil((col * width) / cols), xe = Math.ceil(((col + 1) * width) / cols);
    const ys = Math.ceil((row * height) / rows), ye = Math.ceil(((row + 1) * height) / rows);
    return {x: xs, y: ys, width: xe - xs, height: ye - ys};
  };
  const cells = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const n = cellCount[row * cols + col];
      if (!n) continue;
      const box = cellBox(col, row);
      cells.push({col, row, ...box, diffPixels: n, percent: (n / (box.width * box.height)) * 100});
    }
  }
  cells.sort((p, q) => q.diffPixels - p.diffPixels || p.row - q.row || p.col - q.col);
  let regions = cells.filter((c) => c.percent >= cellMinPercent);
  if (!regions.length && cells.length) regions = [cells[0]];
  return {
    width, height, totalPixels, diffPixels,
    diffPercent: (diffPixels / totalPixels) * 100,
    maxDelta,
    bounds: diffPixels ? {x0, y0, x1, y1} : null,
    grid: {cols, rows},
    regions,
    bands: {top: share(vert[0]), middle: share(vert[1]), bottom: share(vert[2]), left: share(horiz[0]), center: share(horiz[1]), right: share(horiz[2])},
  };
};

/**
 * Name where the difference is: the vertical bands top / middle / bottom and the horizontal bands left / right (a difference in the middle column, or one
 * that spans the whole width, names no horizontal band) that hold at least `minShare` of the differing pixels, biggest first: [{name: 'top', share: 0.72}, {name: 'left', share: 0.65}].
 * Nothing differs -> [].
 */
export const regionNames = (bands, {minShare = DEFAULTS.minShare} = {}) => {
  if (!bands) return [];
  const total = (bands.top ?? 0) + (bands.middle ?? 0) + (bands.bottom ?? 0);
  if (!(total > 0)) return [];
  // a difference that fills all three columns (a full-width band) is not "left" and "right": it names no horizontal band
  const wide = ['left', 'center', 'right'].every((k) => (bands[k] ?? 0) >= minShare - EPS);
  return ['top', 'middle', 'bottom', 'left', 'right']
    .filter((name) => !(wide && (name === 'left' || name === 'right')))
    .map((name) => ({name, share: bands[name] ?? 0}))
    .filter((b) => b.share >= minShare - EPS)
    .sort((p, q) => q.share - p.share);
};

/** True when the difference is above the allowed percentage (equal is fine). */
export const exceedsThreshold = (diffPercent, thresholdPercent = DEFAULTS.thresholdPercent) => diffPercent > thresholdPercent + EPS;

/**
 * Loop-safe periods of a clip given in frames, allowing the clip to miss a whole number of repeats by up to `frameTolerance` frames
 * (default 0 = exact, the same list as loopPeriods(frames / fps, minPeriod, {fps})). A period is a whole number of frames p so that n repeats of it
 * come within `frameTolerance` frames of the clip length. Seconds, shortest first; the whole clip is always included.
 * 449 frames at 30 fps with a tolerance of 1: 150 frames (5 s) is listed because 3 x 150 = 450 is 1 frame off.
 */
export const loopPeriodsWithin = (frames, fps, frameTolerance = 0, minPeriod = DEFAULTS.minPeriod) => {
  if (!Number.isInteger(frames) || frames < 1) throw new RangeError(`frames must be an integer >= 1 (got ${frames})`);
  if (typeof fps !== 'number' || !Number.isFinite(fps) || fps <= 0) throw new RangeError(`fps must be a number > 0 (got ${fps})`);
  if (typeof frameTolerance !== 'number' || !Number.isFinite(frameTolerance) || frameTolerance < 0) throw new RangeError(`frameTolerance must be a number >= 0 (got ${frameTolerance})`);
  if (typeof minPeriod !== 'number' || !Number.isFinite(minPeriod) || minPeriod <= 0) throw new RangeError(`minPeriod must be a number > 0 (got ${minPeriod})`);
  if (frameTolerance === 0) return loopPeriods(frames / fps, minPeriod, {fps});
  const found = new Set();
  const maxRepeats = Math.max(1, Math.min(frames, Math.floor(frames / fps / minPeriod + 1e-6) + 1));
  for (let n = 1; n <= maxRepeats; n++) {
    const p = Math.round(frames / n);
    if (p < 1 || Math.abs(frames - n * p) > frameTolerance + EPS) continue;
    if (n === 1 || p / fps + EPS >= minPeriod) found.add(p);
  }
  return [...found].sort((a, b) => a - b).map((p) => fix(p / fps));
};
