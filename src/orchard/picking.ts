export interface HitCandidate {
  id: string;
  x: number;
  y: number;
  r: number;
  depth: number;
  behind: boolean;
}

export function hitTest(px: number, py: number, candidates: HitCandidate[]): string | null {
  let best: HitCandidate | null = null;
  for (const c of candidates) {
    if (c.behind) continue;
    const inside = (px - c.x) ** 2 + (py - c.y) ** 2 <= c.r * c.r;
    if (inside && (!best || c.depth < best.depth)) best = c;
  }
  return best ? best.id : null;
}
