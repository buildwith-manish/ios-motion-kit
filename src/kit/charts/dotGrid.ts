export type DotGridReveal = 'ripple' | 'rows' | 'seeded';

export interface DotGridOrigin {
  row: number;
  col: number;
}

export interface DotGridBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DotGridOptions {
  rows?: number;
  cols?: number;
  lit?: number;
  litIndices?: readonly number[];
  reveal?: DotGridReveal;
  origin?: DotGridOrigin;
  seed?: number;
  hollow?: readonly number[];
  questionIndices?: readonly number[];
  start?: number;
  stagger?: number;
  revealSeconds?: number;
  label?: string;
}

export interface DotGridValidationIssue {
  path: string;
  message: string;
}

export interface DotGridCell {
  index: number;
  row: number;
  col: number;
  x: number;
  y: number;
  size: number;
}

export interface DotGridLayout {
  x: number;
  y: number;
  width: number;
  height: number;
  cellSize: number;
  gap: number;
  rows: number;
  cols: number;
  cells: readonly DotGridCell[];
}

export interface DotGridModel {
  rows: number;
  cols: number;
  total: number;
  litIndices: readonly number[];
  litSet: ReadonlySet<number>;
  hollowSet: ReadonlySet<number>;
  questionSet: ReadonlySet<number>;
  order: readonly number[];
  rankByIndex: readonly number[];
  revealAt: readonly (number | null)[];
  effectiveStagger: number;
  endAt: number;
}

export const DOT_GRID_DEFAULT_ROWS = 10;
export const DOT_GRID_DEFAULT_COLS = 10;
export const DOT_GRID_DEFAULT_STAGGER = 0.02;
export const DOT_GRID_DEFAULT_REVEAL_SECONDS = 1.6;
/** A plain div per dot stays practical up to thirty by thirty. */
export const DOT_GRID_MAX_CELLS = 900;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const pathAt = (prefix: string, key: string): string => prefix ? `${prefix}.${key}` : key;

const checkIndices = (
  value: unknown,
  name: 'litIndices' | 'hollow' | 'questionIndices',
  total: number,
  prefix: string,
  issues: DotGridValidationIssue[],
): number[] | undefined => {
  if (value === undefined) return undefined;
  const path = pathAt(prefix, name);
  if (!Array.isArray(value)) {
    issues.push({path, message: `${name} must be an array of integer dot indices`});
    return [];
  }
  const indices: number[] = [];
  const seen = new Set<number>();
  value.forEach((item, position) => {
    const itemPath = `${path}[${position}]`;
    if (!Number.isInteger(item) || (item as number) < 0 || (item as number) >= total) {
      issues.push({path: itemPath, message: `index must be an integer from 0 to ${Math.max(0, total - 1)}`});
      return;
    }
    const index = item as number;
    if (seen.has(index)) {
      issues.push({path: itemPath, message: `${name} contains dot ${index} more than once`});
      return;
    }
    seen.add(index);
    indices.push(index);
  });
  return indices;
};

/** Validates public dot-grid options and returns issues ready for project-file path reporting. */
export const dotGridValidationIssues = (input: unknown, prefix = ''): DotGridValidationIssue[] => {
  const issues: DotGridValidationIssue[] = [];
  if (!isRecord(input)) return [{path: prefix || '$', message: 'dotGrid options must be an object'}];

  const rowsValue = input.rows ?? DOT_GRID_DEFAULT_ROWS;
  const colsValue = input.cols ?? DOT_GRID_DEFAULT_COLS;
  const rowsValid = Number.isInteger(rowsValue) && (rowsValue as number) > 0;
  const colsValid = Number.isInteger(colsValue) && (colsValue as number) > 0;
  if (!rowsValid) issues.push({path: pathAt(prefix, 'rows'), message: 'rows must be a positive integer'});
  if (!colsValid) issues.push({path: pathAt(prefix, 'cols'), message: 'cols must be a positive integer'});
  const rows = rowsValid ? rowsValue as number : DOT_GRID_DEFAULT_ROWS;
  const cols = colsValid ? colsValue as number : DOT_GRID_DEFAULT_COLS;
  const product = rows * cols;
  const total = product <= DOT_GRID_MAX_CELLS ? product : 0;
  if (rowsValid && colsValid && product > DOT_GRID_MAX_CELLS) {
    issues.push({path: pathAt(prefix, 'rows'), message: `rows × cols must not exceed ${DOT_GRID_MAX_CELLS} dots`});
  }

  const litValue = input.lit ?? 0;
  if (!Number.isInteger(litValue) || (litValue as number) < 0 || (litValue as number) > total) {
    issues.push({path: pathAt(prefix, 'lit'), message: `lit must be an integer from 0 to ${total}`});
  }
  const lit = Number.isInteger(litValue) ? Math.min(total, Math.max(0, litValue as number)) : 0;
  const litIndices = checkIndices(input.litIndices, 'litIndices', total, prefix, issues);
  const resolvedLit = litIndices ?? Array.from({length: lit}, (_, index) => index);
  const litSet = new Set(resolvedLit);
  const hollow = checkIndices(input.hollow, 'hollow', total, prefix, issues) ?? [];
  const questions = checkIndices(input.questionIndices, 'questionIndices', total, prefix, issues) ?? [];
  hollow.forEach((index, position) => {
    if (litSet.has(index)) issues.push({path: `${pathAt(prefix, 'hollow')}[${position}]`, message: `dot ${index} is lit; hollow dots must be unlit`});
  });
  questions.forEach((index, position) => {
    if (litSet.has(index)) issues.push({path: `${pathAt(prefix, 'questionIndices')}[${position}]`, message: `dot ${index} is lit; question dots must be unlit`});
  });

  const reveal = input.reveal ?? 'ripple';
  if (reveal !== 'ripple' && reveal !== 'rows' && reveal !== 'seeded') {
    issues.push({path: pathAt(prefix, 'reveal'), message: 'reveal must be ripple, rows or seeded'});
  }
  if (input.seed !== undefined && !Number.isInteger(input.seed)) {
    issues.push({path: pathAt(prefix, 'seed'), message: 'seed must be an integer'});
  }
  if (input.origin !== undefined) {
    const origin = input.origin;
    if (!isRecord(origin) || !finite(origin.row) || !finite(origin.col) || origin.row < 0 || origin.row > rows - 1 || origin.col < 0 || origin.col > cols - 1) {
      issues.push({path: pathAt(prefix, 'origin'), message: `origin row and col must be inside the ${rows} by ${cols} grid`});
    }
  }
  if (input.start !== undefined && !finite(input.start)) issues.push({path: pathAt(prefix, 'start'), message: 'start must be finite seconds'});
  if (input.stagger !== undefined && (!finite(input.stagger) || input.stagger < 0)) issues.push({path: pathAt(prefix, 'stagger'), message: 'stagger must be finite seconds >= 0'});
  if (input.revealSeconds !== undefined && (!finite(input.revealSeconds) || input.revealSeconds < 0)) {
    issues.push({path: pathAt(prefix, 'revealSeconds'), message: 'revealSeconds must be finite seconds >= 0'});
  }
  if (input.label !== undefined && (typeof input.label !== 'string' || !input.label.trim())) {
    issues.push({path: pathAt(prefix, 'label'), message: 'label must be a non-empty string'});
  }
  return issues;
};

const seededRandom = (seed: number): (() => number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
};

const seededShuffle = (indices: number[], seed: number): number[] => {
  const random = seededRandom(seed);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return indices;
};

/** Lit-dot indices in deterministic row-major, ripple, or seeded order. */
export const dotGridOrder = (options: DotGridOptions = {}): number[] => {
  const issues = dotGridValidationIssues(options);
  if (issues.length) throw new RangeError(`dotGrid: ${issues[0].path}: ${issues[0].message}`);
  const rows = options.rows ?? DOT_GRID_DEFAULT_ROWS;
  const cols = options.cols ?? DOT_GRID_DEFAULT_COLS;
  const litIndices = options.litIndices ? [...options.litIndices] : Array.from({length: options.lit ?? 0}, (_, index) => index);
  const reveal = options.reveal ?? 'ripple';
  if (reveal === 'rows') return litIndices.sort((a, b) => a - b);
  if (reveal === 'seeded') return seededShuffle(litIndices.sort((a, b) => a - b), options.seed ?? 1);
  const origin = options.origin ?? {row: (rows - 1) / 2, col: (cols - 1) / 2};
  return litIndices.sort((a, b) => {
    const rowA = Math.floor(a / cols), colA = a % cols;
    const rowB = Math.floor(b / cols), colB = b % cols;
    const distanceA = Math.hypot(rowA - origin.row, colA - origin.col);
    const distanceB = Math.hypot(rowB - origin.row, colB - origin.col);
    return distanceA - distanceB || a - b;
  });
};

/** Dot model with a capped reveal schedule; the final lit dot starts no later than `start + revealSeconds`. */
export const dotGridModel = (options: DotGridOptions = {}): DotGridModel => {
  const issues = dotGridValidationIssues(options);
  if (issues.length) throw new RangeError(`dotGrid: ${issues[0].path}: ${issues[0].message}`);
  const rows = options.rows ?? DOT_GRID_DEFAULT_ROWS;
  const cols = options.cols ?? DOT_GRID_DEFAULT_COLS;
  const total = rows * cols;
  const litIndices = options.litIndices ? [...options.litIndices] : Array.from({length: options.lit ?? 0}, (_, index) => index);
  const order = dotGridOrder(options);
  const start = options.start ?? 0;
  const stagger = options.stagger ?? DOT_GRID_DEFAULT_STAGGER;
  const revealSeconds = options.revealSeconds ?? DOT_GRID_DEFAULT_REVEAL_SECONDS;
  const effectiveStagger = order.length <= 1 ? 0 : Math.min(stagger, revealSeconds / (order.length - 1));
  const rankByIndex = Array.from({length: total}, () => -1);
  const revealAt: (number | null)[] = Array.from({length: total}, () => null);
  order.forEach((index, rank) => {
    rankByIndex[index] = rank;
    revealAt[index] = start + rank * effectiveStagger;
  });
  return {
    rows,
    cols,
    total,
    litIndices,
    litSet: new Set(litIndices),
    hollowSet: new Set(options.hollow ?? []),
    questionSet: new Set(options.questionIndices ?? []),
    order,
    rankByIndex,
    revealAt,
    effectiveStagger,
    endAt: order.length ? (revealAt[order[order.length - 1]] ?? start) : start,
  };
};

/** Centres a square-cell grid inside a landscape or portrait box. */
export const dotGridLayout = (rows: number, cols: number, box: DotGridBox, gap = 0): DotGridLayout => {
  if (!Number.isInteger(rows) || rows <= 0 || !Number.isInteger(cols) || cols <= 0 || rows * cols > DOT_GRID_MAX_CELLS) {
    throw new RangeError(`dotGridLayout: rows and cols must be positive integers with at most ${DOT_GRID_MAX_CELLS} dots`);
  }
  if (![box.x, box.y, box.width, box.height, gap].every(Number.isFinite) || box.width <= 0 || box.height <= 0 || gap < 0) {
    throw new RangeError('dotGridLayout: box must be finite and positive, with a finite gap >= 0');
  }
  const availableWidth = box.width - Math.max(0, cols - 1) * gap;
  const availableHeight = box.height - Math.max(0, rows - 1) * gap;
  const cellSize = Math.min(availableWidth / cols, availableHeight / rows);
  if (!(cellSize > 0)) throw new RangeError('dotGridLayout: gap leaves no room for square cells');
  const width = cols * cellSize + (cols - 1) * gap;
  const height = rows * cellSize + (rows - 1) * gap;
  const x = box.x + (box.width - width) / 2;
  const y = box.y + (box.height - height) / 2;
  const cells: DotGridCell[] = Array.from({length: rows * cols}, (_, index) => {
    const row = Math.floor(index / cols);
    const col = index % cols;
    return {index, row, col, x: x + col * (cellSize + gap), y: y + row * (cellSize + gap), size: cellSize};
  });
  return {x, y, width, height, cellSize, gap, rows, cols, cells};
};
