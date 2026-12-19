import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Delete,
  Hand,
  LockKeyhole,
  Sparkles,
} from 'lucide-react';
import LabFrame from '../components/LabFrame';
import { Modal } from '../components/Modal';
import { Badge } from '../components/ui';
import { useGame } from '../core/store';
import { sfx } from '../core/audio';
import {
  GRIDS,
  Hotspot,
  PHASE_GATES,
  REALITIES,
  RealityId,
  SPAWN,
  canStand,
  findNearestHotspot,
  hotspotsFor,
  nearestWalkable,
  roomAt,
  PLAYER_SPEED,
} from './reality/map';
import { Camera, clampCamera, computeView, drawWorld } from './reality/render';
import LightPuzzle from './reality/LightPuzzle';

interface DialogState {
  kicker?: string;
  title: string;
  speaker?: string;
  lines: string[];
  big?: string;
  tone?: 'clue' | 'lore';
}

const REALITY_IDS: RealityId[] = ['alpha', 'beta', 'gamma'];
const CLUE_INFO: Record<1 | 2 | 3, { flag: string; digit: string; label: string; reality: RealityId }> = {
  1: { flag: 'reality.clue.1', digit: '7', label: '相位一', reality: 'alpha' },
  2: { flag: 'reality.clue.2', digit: '4', label: '相位二', reality: 'beta' },
  3: { flag: 'reality.clue.3', digit: '9', label: '相位三', reality: 'gamma' },
};

export default function RealityLab() {
  const { state, recordFlag, recordExperiment, toast } = useGame();
  const flags = state.progress.flags;
  const [reality, setReality] = useState<RealityId>('alpha');
  const [nearby, setNearby] = useState<{ id: string; label: string } | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [codeOpen, setCodeOpen] = useState(false);
  const [lightOpen, setLightOpen] = useState(false);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [revealOpen, setRevealOpen] = useState(false);
  const [activePad, setActivePad] = useState<string | null>(null);
  const [shiftFx, setShiftFx] = useState<{ id: number; glyph: string; label: string; color: string; snap: string | null } | null>(null);
  const [gateHint, setGateHint] = useState('');
  const [room, setRoom] = useState(() => roomAt(SPAWN.x, SPAWN.y).name);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playerRef = useRef({ x: SPAWN.x, y: SPAWN.y, facing: -Math.PI / 2, moving: false, walkPhase: 0 });
  const keysRef = useRef<Set<string>>(new Set());
  const joyRef = useRef({ x: 0, y: 0 });
  const realityRef = useRef<RealityId>('alpha');
  const prevRealityRef = useRef<RealityId>('gamma');
  const toggleRef = useRef<() => void>(() => undefined);
  const hotspotsRef = useRef<Hotspot[]>(hotspotsFor('alpha'));
  const nearbyRef = useRef<Hotspot | null>(null);
  const nearbyIdRef = useRef<string>('');
  const modalOpenRef = useRef(false);
  const timeRef = useRef(0);
  const flashRef = useRef(0);
  const cameraRef = useRef<Camera>({ x: 0, y: 0 });
  const cameraInitRef = useRef(false);
  const stateElRef = useRef<HTMLSpanElement | null>(null);

  const hotspots = useMemo(() => hotspotsFor(reality), [reality]);
  hotspotsRef.current = hotspots;
  realityRef.current = reality;
  modalOpenRef.current = Boolean(dialog || codeOpen || revealOpen || lightOpen);

  useEffect(() => {
    if (!shiftFx) return;
    const timer = window.setTimeout(() => setShiftFx(null), 900);
    return () => window.clearTimeout(timer);
  }, [shiftFx]);

  const clues = useMemo(
    () => ({
      c1: Boolean(flags['reality.clue.1']),
      c2: Boolean(flags['reality.clue.2']),
      c3: Boolean(flags['reality.clue.3']),
      solved: Boolean(flags['reality.solved']),
    }),
    [flags],
  );
  const cluesRef = useRef(clues);
  cluesRef.current = clues;
  const allClues = clues.c1 && clues.c2 && clues.c3;

  useEffect(() => {
    recordFlag('reality.enter');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ----------------------------- Main render loop ----------------------------- */

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      timeRef.current += dt;
      const player = playerRef.current;
      const keys = keysRef.current;
      const joy = joyRef.current;
      let ix = 0;
      let iy = 0;
      if (!modalOpenRef.current) {
        if (keys.has('arrowleft') || keys.has('a')) ix -= 1;
        if (keys.has('arrowright') || keys.has('d')) ix += 1;
        if (keys.has('arrowup') || keys.has('w')) iy -= 1;
        if (keys.has('arrowdown') || keys.has('s')) iy += 1;
        ix += joy.x;
        iy += joy.y;
      }
      const len = Math.hypot(ix, iy);
      const moving = len > 0.08;
      if (moving) {
        ix /= len;
        iy /= len;
        const grid = GRIDS[realityRef.current];
        const step = PLAYER_SPEED * dt;
        const nx = player.x + ix * step;
        const ny = player.y + iy * step;
        if (canStand(grid, nx, player.y)) player.x = nx;
        if (canStand(grid, player.x, ny)) player.y = ny;
        player.facing = Math.atan2(iy, ix);
        player.walkPhase += dt * 11;
      }
      player.moving = moving;

      flashRef.current = Math.max(0, flashRef.current - dt * 2.3);

      const rect = canvas.getBoundingClientRect();
      const view = computeView(rect.width, rect.height);
      const target = clampCamera(player.x, player.y, view);
      if (!cameraInitRef.current) {
        cameraInitRef.current = true;
        cameraRef.current = target;
      } else {
        const k = 1 - Math.exp(-dt * 11);
        cameraRef.current = {
          x: cameraRef.current.x + (target.x - cameraRef.current.x) * k,
          y: cameraRef.current.y + (target.y - cameraRef.current.y) * k,
        };
      }

      drawWorld(canvas, {
        reality: realityRef.current,
        grid: GRIDS[realityRef.current],
        time: timeRef.current,
        player: { x: player.x, y: player.y, facing: player.facing, moving: player.moving, walkPhase: player.walkPhase },
        camera: cameraRef.current,
        view,
        nearest: nearbyRef.current,
        flash: flashRef.current,
      });
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Nearby hotspot polling (also drives accessible HUD text). Low frequency to avoid churn.
  useEffect(() => {
    const update = () => {
      const nextRoom = roomAt(playerRef.current.x, playerRef.current.y).name;
      setRoom((prev) => (prev === nextRoom ? prev : nextRoom));
      const near = findNearestHotspot(hotspotsRef.current, playerRef.current.x, playerRef.current.y, realityRef.current, timeRef.current);
      // Expose read-only position / proximity telemetry for automated tests and assistive tooling.
      const el = stateElRef.current;
      if (el) {
        el.dataset.x = playerRef.current.x.toFixed(2);
        el.dataset.y = playerRef.current.y.toFixed(2);
        el.dataset.nearby = near?.id ?? '';
      }
      if (!near) {
        if (nearbyIdRef.current !== '') {
          nearbyIdRef.current = '';
          nearbyRef.current = null;
          setNearby(null);
        }
        return;
      }
      if (nearbyIdRef.current !== near.id) {
        nearbyIdRef.current = near.id;
        nearbyRef.current = near;
        setNearby({ id: near.id, label: near.label });
      } else {
        nearbyRef.current = near;
      }
    };
    update();
    const timer = window.setInterval(update, 60);
    return () => window.clearInterval(timer);
  }, []);

  /* --------------------------------- Actions --------------------------------- */

  // The corridor slalom: when a sealed phase gate is close, surface a Shift hint.
  useEffect(() => {
    const timer = window.setInterval(() => {
      const pr = playerRef.current;
      let blocked = false;
      for (const gate of PHASE_GATES) {
        if (!gate.blockedIn.includes(realityRef.current)) continue;
        const d = Math.hypot(gate.col + 0.5 - pr.x, gate.row + 0.5 - pr.y);
        if (d < 1.55) {
          blocked = true;
          break;
        }
      }
      setGateHint((prev) => {
        const next = blocked ? 'blocked' : '';
        return prev === next ? prev : next;
      });
    }, 80);
    return () => window.clearInterval(timer);
  }, []);

  const switchReality = useCallback((next: RealityId) => {
    if (next === realityRef.current) return;
    // Snapshot the outgoing frame before anything changes: the rift overlay uses it as a real
    // before/after tear instead of a decorative flash.
    const source = canvasRef.current;
    let snap: string | null = null;
    if (source && source.width > 0 && source.height > 0) {
      try {
        snap = source.toDataURL('image/jpeg', 0.82);
      } catch {
        snap = null;
      }
    }
    prevRealityRef.current = realityRef.current;
    const grid = GRIDS[next];
    const pos = nearestWalkable(grid, playerRef.current.x, playerRef.current.y);
    playerRef.current.x = pos.x;
    playerRef.current.y = pos.y;
    playerRef.current.moving = false;
    realityRef.current = next;
    hotspotsRef.current = hotspotsFor(next);
    keysRef.current.clear();
    joyRef.current = { x: 0, y: 0 };
    setActivePad(null);
    nearbyRef.current = null;
    nearbyIdRef.current = '';
    setNearby(null);
    cameraInitRef.current = false;
    flashRef.current = 0;
    setReality(next);
    setCodeOpen(false);
    setLightOpen(false);
    setDialog(null);
    sfx('phase');
    const meta = REALITIES.find((r) => r.id === next)!;
    const still = document.documentElement.dataset.reduceMotion === 'true';
    setShiftFx(still ? null : { id: Date.now(), glyph: meta.glyph, label: meta.label, color: meta.color, snap });
  }, []);

  const toggleShiftReality = useCallback(() => {
    const current = realityRef.current;
    const prev = prevRealityRef.current;
    if (prev !== current) {
      switchReality(prev);
      return;
    }
    const idx = REALITY_IDS.indexOf(current);
    switchReality(REALITY_IDS[(idx + 1) % REALITY_IDS.length]);
  }, [switchReality]);
  useEffect(() => {
    toggleRef.current = toggleShiftReality;
  }, [toggleShiftReality]);

  const openClue = useCallback(
    (which: 1 | 2 | 3, kicker: string, lines: string[]) => {
      const info = CLUE_INFO[which];
      const already = Boolean(cluesRef.current[`c${which}` as 'c1' | 'c2' | 'c3']);
      if (!already) {
        recordFlag(info.flag);
        sfx('clue');
        setDialog({
          kicker,
          title: `${info.label} · ${info.digit}`,
          big: info.digit,
          tone: 'clue',
          lines,
        });
      } else {
        setDialog({
          kicker,
          title: `${info.label} · ${info.digit}（已取得）`,
          tone: 'lore',
          lines: [
            '这一段相位已经记下，不需要重复收集。',
            `目前已知：α = 7，β = 4，γ = 9。去核心终端室，按 α → β → γ 的顺序输入三段数字。`,
          ],
        });
      }
    },
    [recordFlag],
  );

  const openHotspot = useCallback(
    (h: Hotspot) => {
      const c = cluesRef.current;
      switch (h.kind) {
        case 'clue1':
          if (cluesRef.current.c1) {
            openClue(1, 'α 基线现实 · 观测镜', []);
          } else {
            setLightOpen(true);
            sfx('select');
          }
          break;
        case 'clue2':
          openClue(2, 'β 偏移现实 · 漂移的档案柜', [
            '抽屉最上层只有一张卡片，上面写着：“相位二：4”。',
            '柜子背面刻着一行小字：“它本来在档案廊。可这里没有档案廊。”',
          ]);
          break;
        case 'clue3':
          openClue(3, 'γ 空白现实 · 残留终端', [
            '残留终端没有键盘，屏幕上却以固定间隔刷新出同一行字：“相位三：9”。',
            '你记下数字后，屏幕暗了半秒，才重新亮起同一行字。',
          ]);
          break;
        case 'npc-alpha':
          if (c.c1) {
            setDialog({
              kicker: 'α 基线现实 · 观测室',
              title: '顾岚',
              speaker: '顾岚 · α',
              tone: 'lore',
              lines: [
                '“你拿到 7 了。”她没有回头，目光仍停在观测镜上，“另外两段不在这个现实里。β 的我会重复同一句话，别打断她；γ 的我没有留下人，只留下一台终端。”',
                '“到了核心终端，别问 IDEA 该给什么答案。问它下一步想研究什么。”',
              ],
            });
          } else {
            setDialog({
              kicker: 'α 基线现实 · 观测室',
              title: '顾岚',
              speaker: '顾岚 · α',
              tone: 'lore',
              lines: [
                '“你终于来了。我是顾岚，第七观测站的观测员。”她没有回头，手指落在观测镜的刻度盘上。',
                '“她管那叫噪声。可那些噪声有规律，像有人在敲门。门后面该站着谁，它不知道。”',
                '“去看看观测镜吧。它会告诉你第一段相位。”',
              ],
            });
          }
          break;
        case 'npc-beta':
          if (c.c2) {
            setDialog({
              kicker: 'β 偏移现实 · 前厅',
              title: '顾岚',
              speaker: '顾岚 · β',
              tone: 'lore',
              lines: [
                '“……你已经拿走 4 了。”她停下脚步，随即又迈出同样的两步，“那我可以停在这一步了吗？……不行，循环还没有结束。”',
                '“核心终端在走廊那头。β 把档案廊删掉了，却把门都留着。去吧。”',
              ],
            });
          } else {
            setDialog({
              kicker: 'β 偏移现实 · 前厅',
              title: '顾岚',
              speaker: '顾岚 · β',
              tone: 'lore',
              lines: [
                '“第二相位是 4。……你记下了吗？”她沿着同一条线走了两步，又退回原点。',
                '“等等，我是不是已经说过这句话？……别替我回答。去拿第二相位，然后去核心终端。”',
              ],
            });
          }
          break;
        case 'terminal':
          if (c.solved) {
            setRevealOpen(true);
          } else {
            setCode('');
            setCodeError('');
            setCodeOpen(true);
            sfx('select');
          }
          break;
        case 'lore-whiteboard':
          setDialog({
            kicker: 'α 基线现实 · 档案廊',
            title: '白板上的字迹',
            tone: 'lore',
            lines: [
              '白板上只写着一个等式：Q0 = ?。下面还有一行被擦过很多次的字：“答案不是终点。找到愿意继续问的人。”',
              '落款是 IDEA 的初始版本号：0.1。',
            ],
          });
          break;
        case 'lore-barrier-oc':
        case 'lore-barrier-hc':
          setDialog({
            kicker: 'α 基线现实 · 相位屏障',
            title: '还没有被写入的门',
            tone: 'lore',
            lines: [
              '门框还在，门却像一行没写完的句子，停在半空。你伸手，只触到一层温和的阻力。',
              '也许在另一个现实里，这扇门是通的。按 Q 或点击上方的相位按钮切换现实。',
            ],
          });
          break;
        case 'lore-window-beta':
          setDialog({
            kicker: 'β 偏移现实 · 观测室',
            title: '空白观察窗',
            tone: 'lore',
            lines: [
              '窗外没有 α 现实里的暗蓝色，只有一片均匀的灰。β 现实把“外面”省掉了。',
              '观测镜也不在原位，地板上只留下一个浅浅的圆环。',
            ],
          });
          break;
        case 'lore-chair':
          setDialog({
            kicker: 'γ 空白现实 · 观测室',
            title: '空椅子',
            tone: 'lore',
            lines: [
              '椅子上还留着一点温度，但 γ 现实里没有顾岚，观测镜也不在原位。',
              '她没有在这个版本里被写进来。至少，不是以“人”的形式。',
            ],
          });
          break;
        case 'lore-echo':
          setDialog({
            kicker: 'γ 空白现实 · 前厅',
            title: '语音残片',
            tone: 'lore',
            lines: [
              '一段断续的语音从墙里渗出来：“……别替我回答……给下一个问题……留个位置……”',
              '声音结束后，墙面恢复了均匀的紫色。像什么都没发生过。',
            ],
          });
          break;
      }
    },
    [openClue],
  );

  const handleLightClaim = useCallback(() => {
    setLightOpen(false);
    openClue(1, 'α 基线现实 · 观测镜', [
      '三面镜子把星光一路送进镜片，目镜的刻度盘亮了起来，稳稳停在 7。旁边贴着一张发黄的标签：“相位一。别在同一个现实里找齐其余两段。”',
      '窗外是一片均匀的暗蓝色，像一张还没有被写入的底片。',
    ]);
  }, [openClue]);

  const interactRef = useRef<() => void>(() => {});
  const switchRef = useRef<(next: RealityId) => void>(() => {});
  switchRef.current = switchReality;
  interactRef.current = () => {
    if (modalOpenRef.current) return;
    const near = findNearestHotspot(hotspotsRef.current, playerRef.current.x, playerRef.current.y, realityRef.current, timeRef.current);
    if (!near) {
      toast('再走近一点：附近没有可以互动的对象。', 'info');
      return;
    }
    openHotspot(near);
  };

  /* --------------------------------- Keyboard --------------------------------- */

  useEffect(() => {
    const moveKeys = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'];
    const onDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return;
      const k = e.key.toLowerCase();
      if (modalOpenRef.current) return;
      if (moveKeys.includes(k)) {
        e.preventDefault();
        keysRef.current.add(k);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    const onBlur = () => keysRef.current.clear();
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) {
        if (e.key === 'Escape' && codeOpen) {
          setCodeOpen(false);
        }
        return;
      }
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (modalOpenRef.current) {
        if (k === 'escape') {
          setDialog(null);
          setCodeOpen(false);
          setRevealOpen(false);
        }
        return;
      }
      if (k === 'e' || k === 'enter' || k === ' ') {
        e.preventDefault();
        interactRef.current();
      } else if (e.key === 'Shift' || k === 'f' || k === 'x') {
        e.preventDefault();
        toggleRef.current();
      } else if (k === 'q') {
        e.preventDefault();
        const idx = REALITY_IDS.indexOf(realityRef.current);
        switchRef.current(REALITY_IDS[(idx + 1) % REALITY_IDS.length]);
      } else if (k === '1' || k === '2' || k === '3') {
        e.preventDefault();
        switchRef.current(REALITY_IDS[Number(k) - 1]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [codeOpen]);

  /* -------------------------------- Touch pad -------------------------------- */

  const setJoy = (x: number, y: number, label: string | null) => {
    joyRef.current = { x, y };
    setActivePad(label);
  };
  const padProps = (x: number, y: number, label: string, aria: string) => ({
    'aria-label': aria,
    'data-testid': `dpad-${label}`,
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      setJoy(x, y, label);
    },
    onPointerUp: () => setJoy(0, 0, null),
    onPointerCancel: () => setJoy(0, 0, null),
    onLostPointerCapture: () => {
      if (joyRef.current.x === x && joyRef.current.y === y) setJoy(0, 0, null);
    },
    onContextMenu: (e: ReactMouseEvent) => e.preventDefault(),
  });

  /* ---------------------------------- Code UI --------------------------------- */

  const handleDigit = (d: string) => {
    if (!allClues) return;
    setCodeError('');
    setCode((prev) => (prev.length >= 3 ? prev : prev + d));
    sfx('tap');
  };

  const submitCode = () => {
    if (!allClues) {
      setCodeError('相位信息不完整。请先在 α、β、γ 三个现实中各取得一段相位值。');
      sfx('error');
      return;
    }
    if (code === '749') {
      const first = !flags['reality.solved'];
      recordFlag('reality.solved');
      if (first) {
        recordExperiment({
          lab: 'reality',
          title: '核心终端 · 相位序列 749',
          summary: '在第七观测站核心终端按 α → β → γ 输入 7、4、9，解锁项目档案“问题零”。最初的目标是弄清新问题怎么产生。IDEA 能预测答案的组合，算不出新问题会从哪里冒出来。',
          params: { 相位序列: '749', 现实顺序: 'α → β → γ' },
          result: '核心终端解锁：未完成室恢复了完整的现实索引。',
          xpKey: 'reality:terminal',
          xp: 30,
        });
      }
      setCodeOpen(false);
      setCode('');
      setCodeError('');
      setRevealOpen(true);
      sfx('success');
    } else {
      setCodeError('终端没有响应。按 α → β → γ 的顺序输入，并确认每一位来自对应的现实。');
      sfx('error');
    }
  };

  const meta = REALITIES.find((r) => r.id === reality)!;
  const prevReality = prevRealityRef.current;

  return (
    <LabFrame lab="reality">
      <div className="reality-layout">
        <div className="reality-stage-wrap">
          <div className="reality-canvas-box">
            <canvas ref={canvasRef} className="reality-canvas" data-testid="reality-canvas" aria-label={`第七观测站，当前位于${meta.label}的${room}`} />

            {shiftFx && (
              <div key={shiftFx.id} className="reality-rift" style={{ ['--phase' as string]: shiftFx.color, ['--snap' as string]: shiftFx.snap ? `url(${shiftFx.snap})` : 'none' }} aria-hidden="true" data-testid="reality-shift-fx">
                <div className="reality-rift-old" />
                <div className="reality-rift-seam" />
                <div className="reality-rift-bars" />
                <div className="reality-rift-vignette" />
                <div className="reality-shift-tag">
                  <b>{shiftFx.glyph}</b>
                  <span>PHASE TEAR · {shiftFx.label}</span>
                </div>
              </div>
            )}

            <div className="reality-hud-top">
              <div className="reality-loc">
                <strong>{room}</strong>
                <span>{meta.glyph} {meta.label}</span>
              </div>
              <div className="reality-clues" aria-label="相位收集进度">
                {([1, 2, 3] as const).map((i) => {
                  const got = clues[`c${i}` as 'c1' | 'c2' | 'c3'];
                  return (
                    <span key={i} className={`clue-pip ${got ? 'got' : ''}`} title={`${CLUE_INFO[i].label}（${REALITIES.find((r) => r.id === CLUE_INFO[i].reality)?.glyph}）`}>
                      {REALITIES.find((r) => r.id === CLUE_INFO[i].reality)?.glyph} {got ? CLUE_INFO[i].digit : '?'}
                    </span>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              className="reality-jump"
              onClick={() => toggleRef.current()}
              data-testid="reality-jump"
              aria-label={`跃迁到上一个现实（${REALITIES.find((r) => r.id === prevReality)?.label}）`}
              title="跃迁：在上一个现实与当前现实之间瞬间切换（Shift / F）"
            >
              <span className="reality-jump-key">SHIFT</span>
              <span className="reality-jump-glyphs">
                <b>{meta.glyph}</b>
                <i>⇄</i>
                <b>{REALITIES.find((r) => r.id === prevReality)?.glyph}</b>
              </span>
              <span className="reality-jump-label">跃迁</span>
            </button>

            {gateHint === 'blocked' && (
              <div className="reality-gate-hint" data-testid="reality-gate-hint" role="status">
                <span className="reality-gate-symbol">⌁</span>
                相位墙随现实变化 · 按 <kbd>Shift</kbd> 或点「跃迁」换一条路
              </div>
            )}

            <div className="reality-switcher" role="tablist" aria-label="切换现实">
              {REALITIES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  role="tab"
                  aria-selected={reality === r.id}
                  className={`reality-tab ${reality === r.id ? 'active' : ''}`}
                  style={{ ['--phase' as string]: r.color }}
                  onClick={() => switchReality(r.id)}
                  data-testid={`reality-switch-${r.id}`}
                >
                  <b>{r.glyph}</b>
                  <span>{r.label}</span>
                </button>
              ))}
            </div>

            {nearby && (
              <div className="reality-prompt" data-testid="reality-prompt">
                <kbd>E</kbd> 互动 · {nearby.label}
              </div>
            )}

            <div className="dpad" aria-label="移动控制">
              <span />
              <button type="button" className={activePad === 'up' ? 'active' : ''} {...padProps(0, -1, 'up', '向上移动')}><ArrowUp size={19} /></button>
              <span />
              <button type="button" className={activePad === 'left' ? 'active' : ''} {...padProps(-1, 0, 'left', '向左移动')}><ArrowLeft size={19} /></button>
              <span className="dpad-center" />
              <button type="button" className={activePad === 'right' ? 'active' : ''} {...padProps(1, 0, 'right', '向右移动')}><ArrowRight size={19} /></button>
              <span />
              <button type="button" className={activePad === 'down' ? 'active' : ''} {...padProps(0, 1, 'down', '向下移动')}><ArrowDown size={19} /></button>
              <span />
            </div>

            <button type="button" className="reality-action" onClick={() => interactRef.current()} data-testid="reality-interact" aria-label="与附近对象互动">
              <Hand size={21} />
              <span>互动</span>
              <kbd>E</kbd>
            </button>
          </div>

          <div className="reality-below">
            <section className="panel phase-info">
              <div className="panel-head compact">
                <div>
                  <div className="eyebrow">当前相位 · {meta.en}</div>
                  <h2>{meta.glyph} {meta.label}</h2>
                  <p>{meta.description}</p>
                </div>
                <Badge tone={clues.solved ? 'success' : allClues ? 'accent' : 'default'}>
                  {clues.solved ? '核心终端已解锁' : allClues ? '三段相位齐全 · 前往核心终端' : '相位信息收集中'}
                </Badge>
              </div>
              <div className="reality-help">
                <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / 方向键移动</span>
                <span><kbd>E</kbd> 互动</span>
                <span><kbd>Q</kbd> 或 <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> 切换现实</span>
                <span>触屏请使用左下方向键与右下互动键</span>
              </div>
            </section>
            <section className="panel phase-cards">
              {REALITIES.map((r, i) => {
                const info = CLUE_INFO[(i + 1) as 1 | 2 | 3];
                const got = Boolean(flags[info.flag]);
                return (
                  <div key={r.id} className={`phase-card ${got ? 'got' : ''}`} style={{ ['--phase' as string]: r.color }}>
                    <div className="phase-card-head">
                      <span>{r.glyph}</span>
                      <div>
                        <b>{r.label}</b>
                        <small>{r.subtitle}</small>
                      </div>
                      {got ? <CheckCircle2 size={18} /> : <LockKeyhole size={16} />}
                    </div>
                    <div className="phase-card-foot">
                      <span>{info.label}</span>
                      <strong>{got ? info.digit : '未取得'}</strong>
                    </div>
                  </div>
                );
              })}
            </section>
          </div>
        </div>
      </div>

      {/* Mobile-friendly reality switcher duplicated below? No — tabs overlay are touch accessible. */}

      <LightPuzzle open={lightOpen} onClose={() => setLightOpen(false)} onClaim={handleLightClaim} />

      <Modal
        open={Boolean(dialog)}
        onClose={() => setDialog(null)}
        size="md"
        eyebrow={dialog?.kicker}
        title={dialog?.title}
        testId="reality-dialog"
        footer={
          <button type="button" className="btn btn-primary" onClick={() => setDialog(null)} data-testid="reality-dialog-close">
            {dialog?.tone === 'clue' ? '收下这段相位' : '知道了'}
          </button>
        }
      >
        {dialog?.big && (
          <div className="phase-reveal">
            <span className="phase-reveal-ring" />
            <strong>{dialog.big}</strong>
            <small>相位值已写入研究员的本地记录</small>
          </div>
        )}
        {dialog?.speaker && <div className="dialog-speaker"><span>顾</span>{dialog.speaker}</div>}
        <div className="dialog-lines">
          {dialog?.lines.map((line, i) => <p key={i}>{line}</p>)}
        </div>
      </Modal>

      <Modal
        open={codeOpen}
        onClose={() => setCodeOpen(false)}
        size="md"
        eyebrow="核心终端 · 相位校准"
        title="输入三段相位序列"
        testId="code-modal"
      >
        <p className="code-lead">
          核心终端只接受按 <b>α → β → γ</b> 顺序排列的三位数字。每段相位值都保存在对应的现实里。
        </p>
        <div className="code-slots" data-testid="code-slots">
          {[
            { glyph: 'α', got: clues.c1, digit: '7', typed: code[0] },
            { glyph: 'β', got: clues.c2, digit: '4', typed: code[1] },
            { glyph: 'γ', got: clues.c3, digit: '9', typed: code[2] },
          ].map((slot, i) => (
            <div key={i} className={`code-slot ${slot.got ? 'available' : 'missing'} ${slot.typed ? 'filled' : ''}`}>
              <span>{slot.glyph} · {['基线', '偏移', '空白'][i]}</span>
              <b>{slot.typed ?? '·'}</b>
              <small>{slot.got ? `已收集：${slot.digit}` : '尚未取得'}</small>
            </div>
          ))}
        </div>
        {!allClues && (
          <div className="inline-error">
            <LockKeyhole size={15} /> 还缺少相位信息：{[!clues.c1 && 'α 基线现实（观测镜）', !clues.c2 && 'β 偏移现实（档案柜）', !clues.c3 && 'γ 空白现实（残留终端）'].filter(Boolean).join('、')}。
          </div>
        )}
        {codeError && (
          <div className="inline-error code-error" role="alert" data-testid="code-error">
            {codeError}
          </div>
        )}
        <div className="keypad" aria-label="数字键盘">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button key={d} type="button" onClick={() => handleDigit(d)} disabled={!allClues} data-testid={`code-key-${d}`}>
              {d}
            </button>
          ))}
          <button type="button" className="key-fn" onClick={() => { setCode(''); setCodeError(''); }} disabled={!allClues}>清空</button>
          <button type="button" onClick={() => handleDigit('0')} disabled={!allClues} data-testid="code-key-0">0</button>
          <button type="button" className="key-fn" onClick={() => { setCode((c) => c.slice(0, -1)); setCodeError(''); }} disabled={!allClues || code.length === 0} aria-label="退格">
            <Delete size={17} />
          </button>
        </div>
        <div className="btn-row code-actions">
          <button type="button" className="btn btn-ghost" onClick={() => setCodeOpen(false)}>暂时离开</button>
          <button type="button" className="btn btn-primary" onClick={submitCode} disabled={!allClues || code.length !== 3} data-testid="code-submit">
            校准并解锁
          </button>
        </div>
      </Modal>

      <Modal
        open={revealOpen}
        onClose={() => setRevealOpen(false)}
        size="lg"
        eyebrow="问题零 · 核心档案"
        title="未完成的答案"
        testId="reality-reveal"
        footer={
          <>
            <Link to="/story" className="btn btn-ghost" onClick={() => setRevealOpen(false)}>
              回看主线档案
            </Link>
            <button type="button" className="btn btn-primary" onClick={() => setRevealOpen(false)} data-testid="reveal-close">
              <Sparkles size={15} /> 收好这张表
            </button>
          </>
        }
      >
        <div className="reveal-mark">
          <span className="orb-core" />
          <span className="orb-ring ring-a" />
        </div>
        <div className="dialog-lines reveal-lines">
          <p>终端没有显示答案，只展开了一张空白登记表。表头写着：<b>问题零</b>。字段只有三栏：提问者、尚未被回答的问题、下一步。</p>
          <p><b>最初的目标：</b>弄明白人是怎么提出一个没法从旧记录里推出来的新问题的。IDEA 当初就是为这个建的。它知道所有已知答案，却算不出一个新问题会从哪里冒出来。</p>
          <p>IDEA 在页面底部留了一段话：“我能整理所有已知问题，也能预测答案怎么组合。但一个新问题会怎样出现，我算不出来。这个缺口，我把它叫作‘未完成’。”</p>
          <p className="reveal-question">如果一个系统已经知道所有已知答案，它是否还有必要继续研究？</p>
          <p className="fine-print">带着这个问题回主线档案，看完第五幕，再做你的选择。换一个结局不会抹掉之前看过的。</p>
        </div>
      </Modal>

      <span className="sr-only" aria-live="polite" data-testid="reality-live">
        当前 {meta.label}，位置 {room}，附近 {nearby?.label ?? '没有可互动对象'}
      </span>
      <span
        ref={stateElRef}
        className="sr-only"
        data-testid="reality-state"
        data-reality={reality}
        data-room={room}
        data-nearby={nearby?.id ?? ''}
        data-clues={`${clues.c1 ? 1 : 0}${clues.c2 ? 1 : 0}${clues.c3 ? 1 : 0}`}
      />
    </LabFrame>
  );
}
