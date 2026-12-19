/** Pure logic for the α observation-room light routing puzzle. */

export type Dir = 'R' | 'D' | 'L' | 'U';
export type MirrorSlash = '/' | '\\';
export type MirrorId = 'A' | 'B' | 'C';

export const LIGHT_COLS = 5;
export const LIGHT_ROWS = 5;

/** Mirror cells on the 5×5 glass grid: A at (1,2), B at (1,0), C at (3,0). */
export const LIGHT_MIRRORS: { id: MirrorId; col: number; row: number }[] = [
  { id: 'A', col: 1, row: 2 },
  { id: 'B', col: 1, row: 0 },
  { id: 'C', col: 3, row: 0 },
];

/** Starting orientation: wrong on purpose, so one click per mirror solves it. */
export const LIGHT_START: Record<MirrorId, MirrorSlash> = { A: '\\', B: '\\', C: '/' };

/** The unique solution for the layout above. */
export const LIGHT_SOLUTION: Record<MirrorId, MirrorSlash> = { A: '/', B: '/', C: '\\' };

const DELTA: Record<Dir, [number, number]> = { R: [1, 0], D: [0, 1], L: [-1, 0], U: [0, -1] };

export function reflectDir(dir: Dir, slash: MirrorSlash): Dir {
  if (slash === '/') return ({ R: 'U', U: 'R', L: 'D', D: 'L' } as const)[dir];
  return ({ R: 'D', D: 'R', L: 'U', U: 'L' } as const)[dir];
}

export interface BeamResult {
  /** Points in cell coordinates (cell centers sit at integer + 0.5). */
  points: { x: number; y: number }[];
  solved: boolean;
  exitDir: Dir;
}

/**
 * Cast a beam from the emitter on the left edge (row 2) through the mirrors.
 * The lens sits below column 3; the puzzle is solved when the beam exits downward at x = 3.5.
 */
export function traceLight(orientations: Record<MirrorId, MirrorSlash>): BeamResult {
  const centers = LIGHT_MIRRORS.map((m) => ({ id: m.id, x: m.col + 0.5, y: m.row + 0.5 }));
  let x = -0.12;
  let y = 2.5;
  let dir: Dir = 'R';
  const points: { x: number; y: number }[] = [{ x, y }];
  const seen = new Set<string>();

  for (let step = 0; step < 14; step++) {
    const key = `${x.toFixed(2)},${y.toFixed(2)},${dir}`;
    if (seen.has(key)) break;
    seen.add(key);

    const [dx, dy] = DELTA[dir];
    let boundary = Infinity;
    if (dir === 'R') boundary = LIGHT_COLS - x;
    if (dir === 'L') boundary = x;
    if (dir === 'D') boundary = LIGHT_ROWS - y;
    if (dir === 'U') boundary = y;

    let hit: { id: MirrorId; x: number; y: number } | null = null;
    let hitDist = boundary;
    for (const c of centers) {
      const along = (c.x - x) * dx + (c.y - y) * dy;
      const side = Math.abs((c.x - x) * dy - (c.y - y) * dx);
      if (side < 0.001 && along > 0.01 && along < hitDist - 0.001) {
        hitDist = along;
        hit = c;
      }
    }

    if (hit) {
      x = hit.x;
      y = hit.y;
      points.push({ x, y });
      dir = reflectDir(dir, orientations[hit.id]);
      continue;
    }

    x += dx * (boundary + 0.05);
    y += dy * (boundary + 0.05);
    points.push({ x, y });
    const solved = dir === 'D' && Math.abs(x - 3.5) < 0.01;
    return { points, solved, exitDir: dir };
  }
  return { points, solved: false, exitDir: dir };
}
