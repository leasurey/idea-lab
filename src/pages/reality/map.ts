export type RealityId = 'alpha' | 'beta' | 'gamma';

export const COLS = 20;
export const ROWS = 12;
export const TILE = 48;
export const WORLD_W = COLS * TILE;
export const WORLD_H = ROWS * TILE;
export const PLAYER_SPEED = 4.4; // tiles per second

export interface RealityMeta {
  id: RealityId;
  glyph: string;
  label: string;
  en: string;
  subtitle: string;
  description: string;
  color: string;
}

export const REALITIES: RealityMeta[] = [
  {
    id: 'alpha',
    glyph: 'α',
    label: '基线现实',
    en: 'BASELINE',
    subtitle: '完整的房间，被封存的核心。',
    description: '观测室与档案廊完整保留，核心区被未写入的门挡住。顾岚保持清醒，守在观测镜旁。',
    color: '#5eead4',
  },
  {
    id: 'beta',
    glyph: 'β',
    label: '偏移现实',
    en: 'DRIFT',
    subtitle: '档案廊消失，档案柜漂移到了前厅。',
    description: '通向前厅与档案廊的门已经塌陷，核心终端室与观测室却敞开着。顾岚困在前厅，反复走动、反复说话。',
    color: '#f5a524',
  },
  {
    id: 'gamma',
    glyph: 'γ',
    label: '空白现实',
    en: 'UNWRITTEN',
    subtitle: '骨架还在，内容尚未写入。',
    description: '所有门都开着，但物件稀疏、顾岚不在场。档案廊里只剩一台反复输出同一行字的残留终端。',
    color: '#c084fc',
  },
];

interface DoorState {
  HA: boolean; // hall <-> archive at (col 4, row 5)
  AO: boolean; // archive <-> observation at (col 9, row 3)
  OC: boolean; // observation <-> core at (col 14, row 5)
  HC: boolean; // hall <-> core at (col 9, row 8)
}

export interface PhaseGate {
  col: number;
  row: number;
  /** Realities in which an energy wall occupies this tile. In the others it is open floor. */
  blockedIn: RealityId[];
}

/**
 * "Effect and Cause" style phase slalom in the corridor leading to the core terminal.
 * Two lanes (rows 8 and 9), cols 10–13. Each reality seals different cells, so crossing
 * means walking, shifting, sidestepping and shifting again. α seals the far end so it
 * can never be used as a straight bypass.
 */
export const PHASE_GATES: PhaseGate[] = [
  // α (baseline) never opened this vault wing: every corridor cell is an energy wall there.
  { col: 10, row: 8, blockedIn: ['alpha'] },
  { col: 10, row: 9, blockedIn: ['alpha', 'beta'] },
  // Col 11 upper lane: permanent partition. Only the lower lane passes, and only in β or γ.
  { col: 11, row: 8, blockedIn: ['alpha', 'beta', 'gamma'] },
  { col: 11, row: 9, blockedIn: ['alpha'] },
  // Col 12 upper lane is shared β/γ floor; the lower lane is sealed in γ.
  { col: 12, row: 8, blockedIn: ['alpha'] },
  { col: 12, row: 9, blockedIn: ['alpha', 'gamma'] },
  // Col 13 both lanes: sealed in β and α, open only in γ.
  { col: 13, row: 8, blockedIn: ['alpha', 'beta'] },
  { col: 13, row: 9, blockedIn: ['alpha', 'beta'] },
];

export const PHASE_CORRIDOR = { colMin: 10, colMax: 13, rowMin: 8, rowMax: 9 };

function buildGrid(reality: RealityId, open: DoorState): string[][] {
  const grid: string[][] = [];
  for (let r = 0; r < ROWS; r++) {
    const row: string[] = [];
    for (let c = 0; c < COLS; c++) {
      let tile = '#';
      const inside = r >= 1 && r <= 10 && c >= 1 && c <= 18;
      if (inside) {
        tile = '.';
        if (c === 9) tile = '#';
        if (r === 5) tile = '#';
      }
      row.push(tile);
    }
    grid.push(row);
  }
  const setDoor = (c: number, r: number, open: boolean) => {
    grid[r][c] = open ? '.' : '#';
  };
  setDoor(4, 5, open.HA);
  setDoor(9, 3, open.AO);
  setDoor(14, 5, open.OC);
  setDoor(9, 8, open.HC);

  // Carve the two-lane phase corridor into the core room. Everything around it becomes wall,
  // leaving the lower left of the core room as a dedicated phase-vault approach.
  for (let r = 6; r <= 10; r++) {
    for (let c = 10; c <= PHASE_CORRIDOR.colMax; c++) grid[r][c] = '#';
  }
  for (let r = PHASE_CORRIDOR.rowMin; r <= PHASE_CORRIDOR.rowMax; r++) {
    for (let c = PHASE_CORRIDOR.colMin; c <= PHASE_CORRIDOR.colMax; c++) grid[r][c] = '.';
  }
  for (const gate of PHASE_GATES) {
    if (gate.blockedIn.includes(reality)) grid[gate.row][gate.col] = 'x';
  }
  return grid;
}

export const GRIDS: Record<RealityId, string[][]> = {
  // OC is sealed in every reality: the core chamber can only be entered through the
  // two-lane phase corridor, so the β ⇄ γ slalom cannot be bypassed.
  alpha: buildGrid('alpha', { HA: true, AO: true, OC: false, HC: false }),
  beta: buildGrid('beta', { HA: false, AO: false, OC: false, HC: true }),
  gamma: buildGrid('gamma', { HA: true, AO: true, OC: false, HC: true }),
};

export interface RoomLabel {
  name: string;
  en: string;
  cx: number;
  cy: number;
  cols: [number, number];
  rows: [number, number];
}

export const ROOMS: RoomLabel[] = [
  { name: '档案廊', en: 'ARCHIVE', cx: 4.5, cy: 2.6, cols: [1, 8], rows: [1, 4] },
  { name: '观测室', en: 'OBSERVATION', cx: 14.0, cy: 2.6, cols: [10, 18], rows: [1, 4] },
  { name: '前厅', en: 'LOBBY', cx: 4.5, cy: 8.4, cols: [1, 8], rows: [6, 10] },
  { name: '核心终端室', en: 'CORE', cx: 14.0, cy: 8.4, cols: [10, 18], rows: [6, 10] },
];

export type HotspotKind =
  | 'npc-alpha'
  | 'npc-beta'
  | 'clue1'
  | 'clue2'
  | 'clue3'
  | 'terminal'
  | 'lore-whiteboard'
  | 'lore-barrier-oc'
  | 'lore-barrier-hc'
  | 'lore-window-beta'
  | 'lore-chair'
  | 'lore-echo';

export interface Hotspot {
  id: string;
  kind: HotspotKind;
  x: number;
  y: number;
  radius: number;
  label: string;
  dynamic?: boolean;
}

export const SPAWN = { x: 4.5, y: 8.5 };
export const BETA_NPC_PATROL = { minX: 5.4, maxX: 7.1, y: 8.8, speed: 1.05 };

export function hotspotsFor(reality: RealityId): Hotspot[] {
  const common: Hotspot[] = [];
  if (reality === 'alpha') {
    common.push(
      { id: 'npc-alpha', kind: 'npc-alpha', x: 12.6, y: 2.7, radius: 1.65, label: '顾岚' },
      { id: 'telescope', kind: 'clue1', x: 16.1, y: 2.25, radius: 1.6, label: '观测镜' },
      { id: 'whiteboard', kind: 'lore-whiteboard', x: 2.4, y: 2.2, radius: 1.5, label: '白板' },
      { id: 'barrier-oc', kind: 'lore-barrier-oc', x: 14.5, y: 4.35, radius: 1.3, label: '未写入的门' },
      { id: 'barrier-hc', kind: 'lore-barrier-hc', x: 8.25, y: 8.5, radius: 1.2, label: '相位屏障' },
    );
  } else if (reality === 'beta') {
    common.push(
      { id: 'npc-beta', kind: 'npc-beta', x: 5.6, y: 8.8, radius: 1.65, label: '顾岚', dynamic: true },
      { id: 'cabinet', kind: 'clue2', x: 2.3, y: 7.2, radius: 1.55, label: '漂移的档案柜' },
      { id: 'window-beta', kind: 'lore-window-beta', x: 16.4, y: 2.2, radius: 1.5, label: '空白观察窗' },
      { id: 'terminal', kind: 'terminal', x: 14.2, y: 8.0, radius: 1.55, label: '核心终端' },
    );
  } else {
    common.push(
      { id: 'residual', kind: 'clue3', x: 6.2, y: 2.2, radius: 1.55, label: '残留终端' },
      { id: 'chair', kind: 'lore-chair', x: 12.6, y: 2.7, radius: 1.5, label: '空椅子' },
      { id: 'echo', kind: 'lore-echo', x: 2.6, y: 9.0, radius: 1.4, label: '语音残片' },
      { id: 'terminal', kind: 'terminal', x: 14.2, y: 8.0, radius: 1.55, label: '核心终端' },
    );
  }
  return common;
}

export function tileAt(grid: string[][], col: number, row: number): string {
  if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return '#';
  return grid[row][col];
}

/** Circle collision against blocked tiles; player radius in tiles. */
export function canStand(grid: string[][], x: number, y: number, radius = 0.27): boolean {
  const samples: [number, number][] = [
    [x - radius, y - radius],
    [x + radius, y - radius],
    [x - radius, y + radius],
    [x + radius, y + radius],
    [x, y - radius],
    [x, y + radius],
    [x - radius, y],
    [x + radius, y],
  ];
  for (const [px, py] of samples) {
    const c = Math.floor(px);
    const r = Math.floor(py);
    if (tileAt(grid, c, r) !== '.') return false;
  }
  return true;
}

/** BFS to the closest walkable tile center after a reality switch. */
export function nearestWalkable(grid: string[][], x: number, y: number): { x: number; y: number } {
  if (canStand(grid, x, y)) return { x, y };
  const startC = Math.max(0, Math.min(COLS - 1, Math.floor(x)));
  const startR = Math.max(0, Math.min(ROWS - 1, Math.floor(y)));
  const seen = new Set<string>([`${startC},${startR}`]);
  const queue: [number, number][] = [[startC, startR]];
  while (queue.length) {
    const [c, r] = queue.shift()!;
    if (tileAt(grid, c, r) === '.') return { x: c + 0.5, y: r + 0.5 };
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc;
      const nr = r + dr;
      const key = `${nc},${nr}`;
      if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS || seen.has(key)) continue;
      seen.add(key);
      queue.push([nc, nr]);
    }
  }
  return { ...SPAWN };
}

export function roomAt(x: number, y: number): RoomLabel {
  const c = Math.floor(x);
  const r = Math.floor(y);
  return ROOMS.find((room) => c >= room.cols[0] && c <= room.cols[1] && r >= room.rows[0] && r <= room.rows[1]) ?? ROOMS[2];
}

export function betaNpcPosition(time: number): { x: number; y: number } {
  const { minX, maxX, y, speed } = BETA_NPC_PATROL;
  const span = maxX - minX;
  const t = (time * speed) % (span * 2);
  const x = t <= span ? minX + t : maxX - (t - span);
  return { x, y };
}

export function findNearestHotspot(
  hotspots: Hotspot[],
  x: number,
  y: number,
  reality: RealityId,
  time: number,
): Hotspot | null {
  let best: Hotspot | null = null;
  let bestDist = Infinity;
  for (const h of hotspots) {
    let hx = h.x;
    let hy = h.y;
    if (h.kind === 'npc-beta') {
      const pos = betaNpcPosition(time);
      hx = pos.x;
      hy = pos.y;
    }
    const d = Math.hypot(hx - x, hy - y);
    if (d <= h.radius && d < bestDist) {
      best = { ...h, x: hx, y: hy };
      bestDist = d;
    }
  }
  void reality;
  return best;
}
