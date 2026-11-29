/** Pure geometry for rank-change (bump) lines. */
export interface RankItem {id: string; label: string; /** Rank (1 = top) at each stage. */ ranks: readonly number[]}
export interface XY {x: number; y: number}

export const rankPoints = (ranks: readonly number[], maxRank: number, width: number, height: number): XY[] =>
  ranks.map((r, i) => ({x: ranks.length > 1 ? (i / (ranks.length - 1)) * width : 0, y: maxRank > 1 ? ((r - 1) / (maxRank - 1)) * height : height / 2}));

/** Points drawn at progress 0..1 along the stages; the last one is the moving tip. Rows ease (smoothstep) between stages. */
export const rankLineUpTo = (points: readonly XY[], progress: number, samples = 16): XY[] => {
  if (!points.length) return [];
  const total = (points.length - 1) * Math.max(0, Math.min(1, progress));
  const out: XY[] = [points[0]];
  const at = (s: number): XY => {
    const i = Math.min(points.length - 2, Math.floor(s));
    const t = s - i;
    const a = points[i];
    const b = points[i + 1];
    return {x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t * t * (3 - 2 * t)};
  };
  for (let k = 1; k <= Math.floor(total * samples + 1e-9); k++) out.push(at(k / samples));
  if (total > 0) out.push(at(total));
  return out;
};
