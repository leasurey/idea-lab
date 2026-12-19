import { describe, expect, it } from 'vitest';
import { GRIDS, PHASE_GATES, PHASE_CORRIDOR, canStand, tileAt, type RealityId } from '../src/pages/reality/map';

const REALITIES: RealityId[] = ['alpha', 'beta', 'gamma'];
const COLS: number[] = [];
for (let c = PHASE_CORRIDOR.colMin; c <= PHASE_CORRIDOR.colMax; c += 1) COLS.push(c);
const ROWS = [PHASE_CORRIDOR.rowMin, PHASE_CORRIDOR.rowMax];

function walkable(reality: RealityId, col: number, row: number): boolean {
  return tileAt(GRIDS[reality], col, row) === '.';
}

/** Move through the corridor in one fixed reality without switching. */
function canCrossWithoutSwitch(reality: RealityId): boolean {
  const startCol = PHASE_CORRIDOR.colMin;
  const endCol = PHASE_CORRIDOR.colMax;
  const seen = new Set<string>();
  const queue: Array<[number, number]> = [];
  for (const r of ROWS) {
    if (walkable(reality, startCol, r)) queue.push([startCol, r]);
  }
  while (queue.length > 0) {
    const [c, r] = queue.shift()!;
    const key = `${c},${r}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (c === endCol) return true;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < PHASE_CORRIDOR.colMin || nc > PHASE_CORRIDOR.colMax) continue;
      if (nr < PHASE_CORRIDOR.rowMin || nr > PHASE_CORRIDOR.rowMax) continue;
      if (walkable(reality, nc, nr)) queue.push([nc, nr]);
    }
  }
  return false;
}

/** Shortest walk through the corridor where a reality switch only happens on a cell open in both. */
function minSwitches(startReality: RealityId): { switches: number; path: Array<{ col: number; row: number; reality: RealityId }> } | null {
  const startCol = PHASE_CORRIDOR.colMin;
  const endCol = PHASE_CORRIDOR.colMax;
  const queue: Array<{ col: number; row: number; reality: RealityId; switches: number; path: Array<{ col: number; row: number; reality: RealityId }> }> = [];
  for (const r of ROWS) {
    if (walkable(startReality, startCol, r)) {
      queue.push({ col: startCol, row: r, reality: startReality, switches: 0, path: [{ col: startCol, row: r, reality: startReality }] });
    }
  }
  const seen = new Map<string, number>();
  let best: { switches: number; path: Array<{ col: number; row: number; reality: RealityId }> } | null = null;
  while (queue.length > 0) {
    queue.sort((a, b) => a.switches - b.switches);
    const state = queue.shift()!;
    const key = `${state.col},${state.row},${state.reality}`;
    const prior = seen.get(key);
    if (prior !== undefined && prior <= state.switches) continue;
    seen.set(key, state.switches);
    if (state.col === endCol) {
      if (!best || state.switches < best.switches) best = { switches: state.switches, path: state.path };
      continue;
    }
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nc = state.col + dc;
      const nr = state.row + dr;
      if (nc < PHASE_CORRIDOR.colMin || nc > PHASE_CORRIDOR.colMax) continue;
      if (nr < PHASE_CORRIDOR.rowMin || nr > PHASE_CORRIDOR.rowMax) continue;
      if (!walkable(state.reality, nc, nr)) continue;
      queue.push({
        col: nc,
        row: nr,
        reality: state.reality,
        switches: state.switches,
        path: [...state.path, { col: nc, row: nr, reality: state.reality }],
      });
    }
    for (const next of REALITIES) {
      if (next === state.reality) continue;
      if (!walkable(next, state.col, state.row)) continue;
      queue.push({
        col: state.col,
        row: state.row,
        reality: next,
        switches: state.switches + 1,
        path: [...state.path, { col: state.col, row: state.row, reality: next }],
      });
    }
  }
  return best;
}

describe('phase-gate corridor (Effect and Cause slalom)', () => {
  it('carves a sealed two-lane corridor into the core room', () => {
    for (const reality of REALITIES) {
      const grid = GRIDS[reality];
      // Rows 6, 7 and 10 around the corridor are walls, leaving only rows 8 and 9 passable.
      for (const c of COLS) {
        expect(grid[6][c]).toBe('#');
        expect(grid[7][c]).toBe('#');
        expect(grid[10][c]).toBe('#');
      }
      // Every cell in the two lanes is either open floor or a blocked phase gate, never a plain wall.
      for (const r of ROWS) {
        for (const c of COLS) {
          expect(['.', 'x']).toContain(grid[r][c]);
        }
      }
      // Entry is open in β and γ; the lower entry cell is open only in γ.
      expect(canStand(grid, 10.5, 8.5)).toBe(reality !== 'alpha');
      expect(canStand(grid, 10.5, 9.5)).toBe(reality === 'gamma');
    }
    // The observation-room door into the core chamber is sealed in every reality.
    for (const reality of REALITIES) {
      expect(tileAt(GRIDS[reality], 14, 5)).toBe('#');
    }
  });

  it('matches each phase gate to the grid cells it seals', () => {
    expect(PHASE_GATES.length).toBeGreaterThanOrEqual(4);
    for (const gate of PHASE_GATES) {
      for (const reality of REALITIES) {
        const blocked = gate.blockedIn.includes(reality);
        expect(tileAt(GRIDS[reality], gate.col, gate.row)).toBe(blocked ? 'x' : '.');
      }
    }
    // No single reality can walk straight through the corridor to the chamber.
    for (const reality of REALITIES) {
      expect(canCrossWithoutSwitch(reality)).toBe(false);
    }
  });

  it('is solvable from γ via a β pivot: lower lane → switch → middle → upper lane → switch → exit', () => {
    const result = minSwitches('gamma');
    expect(result).not.toBeNull();
    expect(result!.switches).toBe(2);
    const path = result!.path;
    const realities = path.map((p) => p.reality);
    expect(realities[0]).toBe('gamma');
    expect(realities).toContain('beta');
    expect(realities).not.toContain('alpha');
    expect(realities[realities.length - 1]).toBe('gamma');
    // The route really changes lanes: starts on the lower row and finishes on the upper row.
    expect(path[0].row).toBe(9);
    expect(path[path.length - 1].row).toBe(8);
    // Every reality switch happens on a cell that is open in both realities.
    for (let i = 1; i < path.length; i += 1) {
      const prev = path[i - 1];
      const cur = path[i];
      if (prev.reality !== cur.reality) {
        expect(walkable(prev.reality, cur.col, cur.row)).toBe(true);
        expect(walkable(cur.reality, cur.col, cur.row)).toBe(true);
      }
    }
  });

  it('has no portal bypass: the core terminal sits behind the corridor', () => {
    // Terminal tile (14,8) is open, while every cell in column 13 that touches the chamber
    // only opens for a reality that cannot cross the whole corridor alone.
    expect(tileAt(GRIDS.gamma, 14, 8)).toBe('.');
    expect(minSwitches('beta')!.switches).toBeGreaterThanOrEqual(2);
  });
});
