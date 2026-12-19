import {
  COLS,
  Hotspot,
  PHASE_GATES,
  ROWS,
  RealityId,
  ROOMS,
  TILE,
  WORLD_H,
  WORLD_W,
  betaNpcPosition,
} from './map';

export interface Camera {
  x: number;
  y: number;
}

export interface ViewInfo {
  viewW: number;
  viewH: number;
  scale: number;
}

export interface PlayerRenderState {
  x: number;
  y: number;
  facing: number;
  moving: boolean;
  walkPhase: number;
}

interface Palette {
  floorA: string;
  floorB: string;
  grid: string;
  wallSide: string;
  wallTop: string;
  wallEdge: string;
  accent: string;
  accentRgb: string;
  fog: string;
}

const PALETTES: Record<RealityId, Palette> = {
  alpha: {
    floorA: '#0f1b28',
    floorB: '#122131',
    grid: 'rgba(122, 190, 210, 0.055)',
    wallSide: '#16283a',
    wallTop: '#223b53',
    wallEdge: 'rgba(94, 234, 212, 0.32)',
    accent: '#5eead4',
    accentRgb: '94, 234, 212',
    fog: '#050c14',
  },
  beta: {
    floorA: '#1c1710',
    floorB: '#211b12',
    grid: 'rgba(245, 180, 90, 0.06)',
    wallSide: '#332616',
    wallTop: '#483622',
    wallEdge: 'rgba(245, 165, 36, 0.36)',
    accent: '#f5a524',
    accentRgb: '245, 165, 36',
    fog: '#0f0a04',
  },
  gamma: {
    floorA: '#151125',
    floorB: '#19142c',
    grid: 'rgba(192, 132, 252, 0.065)',
    wallSide: '#241c3c',
    wallTop: '#342a54',
    wallEdge: 'rgba(192, 132, 252, 0.36)',
    accent: '#c084fc',
    accentRgb: '192, 132, 252',
    fog: '#090612',
  },
};

export function computeView(cssW: number, cssH: number): ViewInfo {
  const aspect = Math.max(0.8, Math.min(2.6, cssW / Math.max(1, cssH)));
  let viewW = 768;
  let viewH = viewW / aspect;
  if (viewH > WORLD_H) {
    viewH = WORLD_H;
    viewW = viewH * aspect;
  }
  if (viewW > WORLD_W) {
    viewW = WORLD_W;
    viewH = viewW / aspect;
  }
  return { viewW, viewH, scale: cssW / viewW };
}

export function clampCamera(px: number, py: number, view: ViewInfo): Camera {
  const cx = px * TILE;
  const cy = py * TILE;
  return {
    x: Math.max(0, Math.min(WORLD_W - view.viewW, cx - view.viewW / 2)),
    y: Math.max(0, Math.min(WORLD_H - view.viewH, cy - view.viewH / 2)),
  };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawGlow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, rgb: string, alpha: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawTelescope(ctx: CanvasRenderingContext2D, x: number, y: number, palette: Palette, time: number) {
  ctx.save();
  ctx.translate(x, y);
  drawGlow(ctx, 0, -8, 54, palette.accentRgb, 0.16);
  ctx.strokeStyle = 'rgba(210, 230, 245, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(-13, 26);
  ctx.moveTo(0, 2);
  ctx.lineTo(13, 26);
  ctx.moveTo(0, 2);
  ctx.lineTo(0, 28);
  ctx.stroke();
  ctx.save();
  ctx.rotate(-0.95);
  roundRect(ctx, -8, -34, 16, 42, 6);
  ctx.fillStyle = '#22364b';
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  roundRect(ctx, -10, -40, 20, 10, 4);
  ctx.fillStyle = palette.accent;
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = palette.accent;
  ctx.globalAlpha = 0.65 + 0.25 * Math.sin(time * 2.3);
  ctx.beginPath();
  ctx.arc(-19, -19, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWhiteboard(ctx: CanvasRenderingContext2D, x: number, y: number, palette: Palette) {
  ctx.save();
  ctx.translate(x, y);
  roundRect(ctx, -60, -34, 120, 68, 6);
  ctx.fillStyle = '#0c1723';
  ctx.fill();
  ctx.strokeStyle = 'rgba(190, 222, 240, 0.45)';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = 'rgba(222, 240, 250, 0.8)';
  ctx.font = '600 13px ui-monospace, Consolas, monospace';
  ctx.fillText('Q0 = ?', -48, -12);
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-48, 1);
  ctx.lineTo(20, 1);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(190, 222, 240, 0.3)';
  ctx.beginPath();
  ctx.moveTo(-48, 13);
  ctx.lineTo(40, 13);
  ctx.moveTo(-48, 23);
  ctx.lineTo(-4, 23);
  ctx.stroke();
  ctx.fillStyle = palette.accent;
  ctx.fillRect(32, -22, 14, 8);
  ctx.restore();
}

function drawCabinet(ctx: CanvasRenderingContext2D, x: number, y: number, palette: Palette, drifting: boolean, time: number) {
  ctx.save();
  const bob = drifting ? Math.sin(time * 1.8) * 2 : 0;
  ctx.translate(x, y - 8 + bob);
  if (drifting) drawGlow(ctx, 0, 0, 64, palette.accentRgb, 0.18);
  roundRect(ctx, -31, -40, 62, 78, 7);
  ctx.fillStyle = '#3a2a17';
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    roundRect(ctx, -23, -31 + i * 22, 46, 16, 3);
    ctx.fillStyle = 'rgba(16, 12, 8, 0.55)';
    ctx.fill();
    ctx.fillStyle = palette.accent;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(-5, -25 + i * 22, 10, 3);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawTerminal(ctx: CanvasRenderingContext2D, x: number, y: number, palette: Palette, time: number, label = 'Q0') {
  ctx.save();
  ctx.translate(x, y - 6);
  drawGlow(ctx, 0, -16, 68, palette.accentRgb, 0.2);
  roundRect(ctx, -36, -34, 72, 46, 7);
  ctx.fillStyle = '#071019';
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = `rgba(${palette.accentRgb}, ${0.74 + 0.2 * Math.sin(time * 2.1)})`;
  ctx.font = '700 18px ui-monospace, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, -7);
  ctx.fillStyle = `rgba(${palette.accentRgb}, 0.4)`;
  ctx.fillRect(-24, -2, 48, 3);
  ctx.fillStyle = '#1e3043';
  ctx.fillRect(-10, 12, 20, 8);
  ctx.fillRect(-30, 20, 60, 8);
  ctx.fillStyle = `rgba(${palette.accentRgb}, 0.55)`;
  ctx.fillRect(-26, 22, 18, 3);
  ctx.fillRect(8, 22, 7, 3);
  ctx.restore();
}

function drawChair(ctx: CanvasRenderingContext2D, x: number, y: number, palette: Palette, time: number) {
  ctx.save();
  ctx.translate(x, y);
  drawGlow(ctx, 0, 0, 44, palette.accentRgb, 0.1);
  ctx.strokeStyle = `rgba(${palette.accentRgb}, ${0.25 + 0.1 * Math.sin(time * 2)})`;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 4]);
  roundRect(ctx, -16, -10, 32, 34, 8);
  ctx.stroke();
  ctx.setLineDash([]);
  roundRect(ctx, -19, -28, 38, 24, 8);
  ctx.stroke();
  ctx.fillStyle = `rgba(${palette.accentRgb}, 0.18)`;
  ctx.beginPath();
  ctx.arc(0, -34, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.font = '500 10px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('未在场', 0, 42);
  ctx.restore();
}

function drawNpc(ctx: CanvasRenderingContext2D, x: number, y: number, palette: Palette, time: number, mode: 'alpha' | 'beta') {
  ctx.save();
  const bob = mode === 'beta' ? Math.abs(Math.sin(time * 4.2)) * 2 : Math.sin(time * 1.6) * 0.8;
  ctx.translate(x, y - bob);
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(0, 20, 15, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  drawGlow(ctx, 0, -6, 48, palette.accentRgb, mode === 'alpha' ? 0.2 : 0.26 + 0.08 * Math.sin(time * 3));
  // cloak
  ctx.beginPath();
  ctx.moveTo(-13, 18);
  ctx.quadraticCurveTo(-15, -8, 0, -14);
  ctx.quadraticCurveTo(15, -8, 13, 18);
  ctx.closePath();
  ctx.fillStyle = mode === 'alpha' ? '#1d5f66' : '#7a541c';
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  // head
  ctx.beginPath();
  ctx.arc(0, -22, 9.5, 0, Math.PI * 2);
  ctx.fillStyle = '#f3d9c2';
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  // hair arc
  ctx.beginPath();
  ctx.arc(0, -24, 9.5, Math.PI * 1.05, Math.PI * 1.95);
  ctx.strokeStyle = mode === 'alpha' ? '#17343b' : '#3d2c14';
  ctx.lineWidth = 4.2;
  ctx.stroke();
  // label
  ctx.font = '600 11px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
  const label = mode === 'alpha' ? '顾岚 · α' : '顾岚 · β';
  const tw = ctx.measureText(label).width + 14;
  roundRect(ctx, -tw / 2, -54, tw, 19, 9);
  ctx.fillStyle = 'rgba(4, 9, 15, 0.78)';
  ctx.fill();
  ctx.fillStyle = palette.accent;
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, -41);
  // small echo ring for loops
  if (mode === 'beta') {
    const ring = (time * 0.9) % 1;
    ctx.globalAlpha = (1 - ring) * 0.5;
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, -20, 16 + ring * 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawPlayer(ctx: CanvasRenderingContext2D, player: PlayerRenderState, palette: Palette, time: number) {
  ctx.save();
  const px = player.x * TILE;
  const py = player.y * TILE;
  const bob = player.moving ? Math.sin(player.walkPhase) * 1.6 : Math.sin(time * 1.8) * 0.6;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(px, py + 12, 13, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  drawGlow(ctx, px, py - 6 + bob, 34, palette.accentRgb, 0.2);
  ctx.translate(px, py - 4 + bob);
  // direction wedge
  ctx.save();
  ctx.rotate(player.facing);
  ctx.fillStyle = `rgba(${palette.accentRgb}, 0.9)`;
  ctx.beginPath();
  ctx.moveTo(15, 0);
  ctx.lineTo(7, -5);
  ctx.lineTo(7, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // researcher body
  ctx.beginPath();
  ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
  ctx.fillStyle = '#eef5ff';
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = palette.accent;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 1.5, 6.3, 0, Math.PI * 2);
  ctx.fillStyle = '#142235';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-2.4, 0, 1.5, 0, Math.PI * 2);
  ctx.arc(2.4, 0, 1.5, 0, Math.PI * 2);
  ctx.fillStyle = palette.accent;
  ctx.fill();
  // name pill
  ctx.font = '600 10px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
  const label = '你';
  const tw = 24;
  roundRect(ctx, -tw / 2, -35, tw, 16, 8);
  ctx.fillStyle = 'rgba(4, 9, 15, 0.78)';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, -23);
  ctx.restore();
}

function drawBarrier(ctx: CanvasRenderingContext2D, x: number, y: number, horizontal: boolean, palette: Palette, time: number, crack = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  const pulse = 0.6 + 0.3 * Math.sin(time * 3.2);
  ctx.strokeStyle = `rgba(${palette.accentRgb}, ${crack ? 0.45 : pulse})`;
  ctx.lineWidth = 3;
  if (!crack) {
    ctx.shadowColor = palette.accent;
    ctx.shadowBlur = 16;
  }
  ctx.setLineDash(crack ? [5, 6] : [10, 6]);
  ctx.lineDashOffset = -time * 18;
  ctx.beginPath();
  if (horizontal) {
    ctx.moveTo(-24, 0);
    ctx.lineTo(24, 0);
  } else {
    ctx.moveTo(0, -24);
    ctx.lineTo(0, 24);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.shadowBlur = 0;
  if (crack) {
    ctx.strokeStyle = `rgba(${palette.accentRgb}, 0.5)`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-14, -12);
    ctx.lineTo(-2, 0);
    ctx.lineTo(10, -8);
    ctx.moveTo(-10, 12);
    ctx.lineTo(2, 2);
    ctx.lineTo(14, 12);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPhaseGate(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  blocked: boolean,
  palette: Palette,
  time: number,
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, TILE, TILE);
  ctx.clip();
  if (blocked) {
    const pulse = 0.76 + 0.24 * Math.sin(time * 4.8 + px * 0.021 + py * 0.013);
    // dark glass backing so the wall reads clearly over the tile floor
    ctx.fillStyle = 'rgba(4, 8, 15, 0.62)';
    ctx.fillRect(px, py, TILE, TILE);
    const grad = ctx.createLinearGradient(px, py, px + TILE, py + TILE);
    grad.addColorStop(0, `rgba(${palette.accentRgb}, ${0.3 * pulse})`);
    grad.addColorStop(0.5, `rgba(${palette.accentRgb}, ${0.62 * pulse})`);
    grad.addColorStop(1, `rgba(${palette.accentRgb}, ${0.3 * pulse})`);
    ctx.fillStyle = grad;
    ctx.fillRect(px, py, TILE, TILE);

    // diagonal lattice of an energy curtain
    ctx.strokeStyle = `rgba(${palette.accentRgb}, ${0.62 * pulse})`;
    ctx.lineWidth = 1.1;
    ctx.shadowColor = palette.accent;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    for (let k = -TILE; k < TILE; k += 12) {
      const shift = (time * 18) % 12;
      ctx.moveTo(px + k + shift, py);
      ctx.lineTo(px + k + shift + TILE * 0.62, py + TILE);
      ctx.moveTo(px + k + shift + TILE, py);
      ctx.lineTo(px + k + shift + TILE * 0.38, py + TILE);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    // top and bottom emitter rails
    ctx.fillStyle = `rgba(255, 255, 255, ${0.82 * pulse})`;
    ctx.fillRect(px + 3, py + 4, TILE - 6, 3);
    ctx.fillRect(px + 3, py + TILE - 7, TILE - 6, 3);
    ctx.fillStyle = palette.accent;
    ctx.shadowColor = palette.accent;
    ctx.shadowBlur = 14;
    ctx.fillRect(px + 3, py + 4, TILE - 6, 1.5);
    ctx.fillRect(px + 3, py + TILE - 7, TILE - 6, 1.5);
    ctx.shadowBlur = 0;

    // travelling scan bars
    const bars = 3;
    for (let i = 0; i < bars; i += 1) {
      const yy = py + ((time * 54 + (i * TILE) / bars + px * 0.1) % TILE);
      ctx.fillStyle = `rgba(255,255,255,${0.28 * pulse})`;
      ctx.fillRect(px, yy, TILE, 2);
    }

    // bright frame + phase-coloured corner brackets
    ctx.strokeStyle = `rgba(${palette.accentRgb}, ${0.82 * pulse})`;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3);
    ctx.strokeStyle = `rgba(255,255,255,${0.78 * pulse})`;
    ctx.lineWidth = 2.4;
    const b = 9;
    ctx.beginPath();
    ctx.moveTo(px + 1.5, py + 1.5 + b); ctx.lineTo(px + 1.5, py + 1.5); ctx.lineTo(px + 1.5 + b, py + 1.5);
    ctx.moveTo(px + TILE - 1.5 - b, py + 1.5); ctx.lineTo(px + TILE - 1.5, py + 1.5); ctx.lineTo(px + TILE - 1.5, py + 1.5 + b);
    ctx.moveTo(px + 1.5, py + TILE - 1.5 - b); ctx.lineTo(px + 1.5, py + TILE - 1.5); ctx.lineTo(px + 1.5 + b, py + TILE - 1.5);
    ctx.moveTo(px + TILE - 1.5 - b, py + TILE - 1.5); ctx.lineTo(px + TILE - 1.5, py + TILE - 1.5); ctx.lineTo(px + TILE - 1.5, py + TILE - 1.5 - b);
    ctx.stroke();

    // small diamond core
    const cx = px + TILE / 2;
    const cy = py + TILE / 2;
    const r = 7 + Math.sin(time * 5.5) * 1.8;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r, cy);
    ctx.closePath();
    ctx.fillStyle = `rgba(255,255,255,${0.9 * pulse})`;
    ctx.shadowColor = palette.accent;
    ctx.shadowBlur = 16;
    ctx.fill();
    ctx.shadowBlur = 0;
  } else {
    // opened phase gate: ghost outline of the wall that exists in other realities
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = `rgba(${palette.accentRgb}, 0.24)`;
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 5.5, py + 5.5, TILE - 11, TILE - 11);
    ctx.setLineDash([]);
    ctx.strokeStyle = `rgba(${palette.accentRgb}, 0.2)`;
    ctx.beginPath();
    ctx.moveTo(px + 13, py + TILE / 2);
    ctx.lineTo(px + 19, py + TILE / 2 - 5);
    ctx.lineTo(px + 25, py + TILE / 2);
    ctx.lineTo(px + 31, py + TILE / 2 - 5);
    ctx.lineTo(px + 37, py + TILE / 2);
    ctx.stroke();
  }
  ctx.restore();
}

export interface DrawParams {
  reality: RealityId;
  grid: string[][];
  time: number;
  player: PlayerRenderState;
  camera: Camera;
  view: ViewInfo;
  nearest: Hotspot | null;
  flash: number;
}

export function drawWorld(canvas: HTMLCanvasElement, p: DrawParams): void {
  const cssW = canvas.clientWidth;
  const cssH = canvas.clientHeight;
  if (cssW <= 0 || cssH <= 0) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const targetW = Math.round(cssW * dpr);
  const targetH = Math.round(cssH * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const palette = PALETTES[p.reality];
  const { view, camera, time, grid, player } = p;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = palette.fog;
  ctx.fillRect(0, 0, cssW, cssH);

  ctx.save();
  ctx.scale(view.scale, view.scale);
  ctx.translate(-camera.x, -camera.y);

  const cStart = Math.max(0, Math.floor(camera.x / TILE) - 1);
  const cEnd = Math.min(COLS - 1, Math.ceil((camera.x + view.viewW) / TILE) + 1);
  const rStart = Math.max(0, Math.floor(camera.y / TILE) - 1);
  const rEnd = Math.min(ROWS - 1, Math.ceil((camera.y + view.viewH) / TILE) + 1);

  // floor tiles
  for (let r = rStart; r <= rEnd; r++) {
    for (let c = cStart; c <= cEnd; c++) {
      const px = c * TILE;
      const py = r * TILE;
      if (grid[r][c] === '.' || grid[r][c] === 'x') {
        ctx.fillStyle = (c + r) % 2 === 0 ? palette.floorA : palette.floorB;
        ctx.fillRect(px, py, TILE, TILE);
        ctx.strokeStyle = palette.grid;
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
        // doorway accent strip
        if (r === 5 || c === 9) {
          ctx.fillStyle = `rgba(${palette.accentRgb}, 0.22)`;
          if (r === 5) ctx.fillRect(px, py + 20, TILE, 6);
          else ctx.fillRect(px + 20, py, 6, TILE);
        }
      }
    }
  }

  // phase walls: solid energy fields in the realities that seal each cell, faint ghosts elsewhere
  for (const gate of PHASE_GATES) {
    if (gate.col < cStart - 1 || gate.col > cEnd + 1 || gate.row < rStart - 1 || gate.row > rEnd + 1) continue;
    drawPhaseGate(ctx, gate.col * TILE, gate.row * TILE, gate.blockedIn.includes(p.reality), palette, time);
  }

  // room floor titles
  ctx.textAlign = 'center';
  for (const room of ROOMS) {
    const rx = room.cx * TILE;
    const ry = room.cy * TILE;
    if (rx < camera.x - 160 || rx > camera.x + view.viewW + 160 || ry < camera.y - 120 || ry > camera.y + view.viewH + 120) continue;
    ctx.fillStyle = `rgba(${palette.accentRgb}, 0.075)`;
    ctx.font = '800 34px -apple-system, "Segoe UI", sans-serif';
    ctx.fillText(room.en, rx, ry + 6);
    ctx.fillStyle = `rgba(230, 240, 250, 0.13)`;
    ctx.font = '600 12px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(room.name, rx, ry + 26);
  }

  // walls (only those touching walkable tiles, to keep outer void clean)
  const touchesFloor = (r: number, c: number) => {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (tileVisibleWalkable(grid, r + dr, c + dc)) return true;
      }
    }
    return false;
  };
  for (let r = rStart; r <= rEnd; r++) {
    for (let c = cStart; c <= cEnd; c++) {
      if (grid[r][c] === '#' && touchesFloor(r, c)) {
        const px = c * TILE;
        const py = r * TILE;
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(px, py + 2, TILE, 16);
        ctx.fillStyle = palette.wallSide;
        ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = palette.wallTop;
        ctx.fillRect(px, py - 10, TILE, TILE - 4);
        ctx.strokeStyle = palette.wallEdge;
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py - 9.5, TILE - 1, TILE - 5);
        // subtle top highlight
        ctx.fillStyle = 'rgba(255,255,255,0.035)';
        ctx.fillRect(px + 2, py - 8, TILE - 4, 4);
      }
    }
  }

  // phase-written / unwritten door hints
  if (p.reality === 'alpha') {
    drawBarrier(ctx, 14.5 * TILE, 5.5 * TILE, true, palette, time);
    drawBarrier(ctx, 9.5 * TILE, 8.5 * TILE, false, palette, time);
  } else if (p.reality === 'beta') {
    drawBarrier(ctx, 4.5 * TILE, 5.5 * TILE, true, palette, time, true);
    drawBarrier(ctx, 9.5 * TILE, 3.5 * TILE, false, palette, time, true);
  }

  // observation window glow on the top wall
  if (p.reality === 'alpha' || p.reality === 'beta' || p.reality === 'gamma') {
    const wx = 14.5 * TILE;
    const wy = 1.25 * TILE;
    const alpha = p.reality === 'alpha' ? 0.22 : p.reality === 'beta' ? 0.05 : 0.1;
    ctx.fillStyle = `rgba(${palette.accentRgb}, ${alpha})`;
    ctx.fillRect(wx - 96, wy, 192, 8);
  }

  // furniture & NPCs
  if (p.reality === 'alpha') {
    drawTelescope(ctx, 16.1 * TILE, 2.25 * TILE, palette, time);
    drawWhiteboard(ctx, 2.5 * TILE, 2.3 * TILE, palette);
    drawCabinet(ctx, 6.2 * TILE, 2.3 * TILE, palette, false, time);
    drawTerminal(ctx, 14.2 * TILE, 8.0 * TILE, palette, time, 'Q0');
    drawNpc(ctx, 12.6 * TILE, 2.7 * TILE, palette, time, 'alpha');
  } else if (p.reality === 'beta') {
    drawCabinet(ctx, 2.3 * TILE, 7.2 * TILE, palette, true, time);
    drawTerminal(ctx, 14.2 * TILE, 8.0 * TILE, palette, time, 'Q0');
    const npc = betaNpcPosition(time);
    drawNpc(ctx, npc.x * TILE, (npc.y + 0.08) * TILE, palette, time, 'beta');
    // observation room has lost its telescope
    ctx.strokeStyle = `rgba(${palette.accentRgb}, 0.22)`;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(16.1 * TILE, 2.25 * TILE, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    drawTerminal(ctx, 6.2 * TILE, 2.2 * TILE, palette, time, '9');
    drawChair(ctx, 12.6 * TILE, 2.7 * TILE, palette, time);
    drawTerminal(ctx, 14.2 * TILE, 8.0 * TILE, palette, time, 'Q0');
    // faint echo of the opening 3-cycle
    ctx.fillStyle = `rgba(${palette.accentRgb}, ${0.06 + 0.03 * Math.sin(time * 2)})`;
    ctx.font = '700 22px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('7 · 4 · 9 · 7 · 4 · 9', 10.5 * TILE, 9.6 * TILE);
  }

  // ambient motes
  for (let i = 0; i < 16; i++) {
    const seed = i * 137.5 + (p.reality === 'alpha' ? 0 : p.reality === 'beta' ? 51 : 103);
    const mx = ((Math.sin(seed) * 0.5 + 0.5) * WORLD_W + Math.sin(time * 0.25 + i) * 24) % WORLD_W;
    const my = ((Math.cos(seed * 1.7) * 0.5 + 0.5) * WORLD_H + Math.cos(time * 0.21 + i * 1.3) * 20 + WORLD_H) % WORLD_H;
    ctx.fillStyle = `rgba(${palette.accentRgb}, ${0.14 + 0.12 * Math.sin(time * 1.4 + i)})`;
    ctx.beginPath();
    ctx.arc(mx, my, i % 3 === 0 ? 2 : 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // nearest-object ring + prompt bubble
  if (p.nearest) {
    const hx = p.nearest.x * TILE;
    const hy = p.nearest.y * TILE;
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.45 + pulse * 0.4})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(hx, hy - 4, 29 + pulse * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = `rgba(${palette.accentRgb}, 0.85)`;
    ctx.beginPath();
    ctx.arc(hx, hy - 4, 37 + pulse * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawPlayer(ctx, player, palette, time);

  // subtle tile lighting pulse near player
  drawGlow(ctx, player.x * TILE, player.y * TILE, 150, palette.accentRgb, 0.055);

  ctx.restore();

  // vignette overlay (screen space)
  const vg = ctx.createRadialGradient(cssW / 2, cssH * 0.48, Math.min(cssW, cssH) * 0.28, cssW / 2, cssH / 2, Math.max(cssW, cssH) * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.52)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, cssW, cssH);

  // phase switch flash: a brief "Effect and Cause" style ripple of colour, scan bands and an expanding ring
  if (p.flash > 0) {
    const f = Math.min(1, p.flash);
    ctx.fillStyle = `rgba(${palette.accentRgb}, ${f * 0.46})`;
    ctx.fillRect(0, 0, cssW, cssH);
    ctx.fillStyle = `rgba(255,255,255, ${f * 0.32})`;
    ctx.fillRect(0, 0, cssW, cssH);
    const sx = (player.x * TILE - camera.x) * view.scale;
    const sy = (player.y * TILE - camera.y) * view.scale;
    ctx.save();
    const ringR = (1 - f) * Math.max(cssW, cssH) * 0.62 + 16;
    ctx.strokeStyle = `rgba(255,255,255,${Math.min(0.7, f * 0.72)})`;
    ctx.lineWidth = 2 + f * 2.5;
    ctx.beginPath();
    ctx.arc(sx, sy, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(${palette.accentRgb},${Math.min(0.65, f * 0.7)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, ringR + 14 + (1 - f) * 26, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 7; i++) {
      const bandH = 5 + i * 3;
      const bandY = ((i + 0.5) / 7) * cssH + Math.sin(time * 9 + i * 1.7) * f * 16;
      const shift = Math.sin(time * 43 + i * 2.1) * f * 36;
      ctx.fillStyle = i % 2 === 0 ? `rgba(${palette.accentRgb},${f * 0.24})` : `rgba(255,255,255,${f * 0.12})`;
      ctx.fillRect(shift, bandY, cssW, bandH);
    }
    ctx.restore();
  }
}

function tileVisibleWalkable(grid: string[][], r: number, c: number): boolean {
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return false;
  return grid[r][c] === '.' || grid[r][c] === 'x';
}
