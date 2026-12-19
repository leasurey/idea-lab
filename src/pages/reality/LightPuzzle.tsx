import { useEffect, useMemo, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Lightbulb, RotateCcw, Sparkles } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { sfx } from '../../core/audio';
import {
  LIGHT_COLS as COLS,
  LIGHT_MIRRORS as MIRRORS,
  LIGHT_ROWS as ROWS,
  LIGHT_SOLUTION,
  LIGHT_START as START,
  traceLight as traceBeam,
  type MirrorId,
  type MirrorSlash,
} from '../../core/reality/light';

const CELL = 96;
const X0 = 64;
const Y0 = 38;
const VIEW_W = 560;
const VIEW_H = 668;

const px = (x: number) => X0 + x * CELL;
const py = (y: number) => Y0 + y * CELL;

const STARS = Array.from({ length: 46 }, (_, i) => {
  const a = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  const b = Math.sin(i * 78.233 + 1.7) * 24634.6345;
  return {
    x: 42 + (a - Math.floor(a)) * 480,
    y: 22 + (b - Math.floor(b)) * 516,
    r: 0.7 + ((a - Math.floor(a)) * 1.5),
    o: 0.25 + ((b - Math.floor(b)) * 0.55),
  };
});

export default function LightPuzzle({ open, onClose, onClaim }: { open: boolean; onClose: () => void; onClaim: () => void }) {
  const [orientations, setOrientations] = useState<Record<MirrorId, MirrorSlash>>(START);
  const [turns, setTurns] = useState(0);
  const [hintId, setHintId] = useState<MirrorId | null>(null);

  useEffect(() => {
    if (open) {
      setOrientations(START);
      setTurns(0);
      setHintId(null);
    }
  }, [open]);

  const beam = useMemo(() => traceBeam(orientations), [orientations]);
  const solved = beam.solved;

  useEffect(() => {
    if (open && solved) sfx('success');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [solved, open]);

  const rotate = (id: MirrorId) => {
    if (solved) return;
    sfx('tap');
    setTurns((t) => t + 1);
    setHintId(null);
    setOrientations((prev) => ({ ...prev, [id]: prev[id] === '/' ? '\\' : '/' }));
  };

  const showHint = () => {
    const wrong = MIRRORS.map((m) => m.id).find((id) => orientations[id] !== LIGHT_SOLUTION[id]);
    setHintId(wrong ?? null);
    if (wrong) sfx('select');
  };

  const onMirrorKey = (e: ReactKeyboardEvent<SVGGElement>, id: MirrorId) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      rotate(id);
    }
  };

  const beamPoints = useMemo(() => {
    const pts = [...beam.points];
    if (beam.solved) pts.push({ x: 3.5, y: ROWS + 0.52 });
    return pts.map((p) => `${px(p.x).toFixed(1)},${py(p.y).toFixed(1)}`).join(' ');
  }, [beam]);

  const last = beam.points[beam.points.length - 1] ?? { x: 0, y: 0 };
  const endX = px(last.x);
  const endY = py(last.y);
  const lensX = px(3.5);
  const lensY = py(ROWS + 0.62);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      eyebrow="α 基线现实 · 观测镜"
      title="把星光引到镜片"
      testId="light-puzzle-modal"
    >
      <div className={`light-puzzle ${solved ? 'solved' : ''}`} data-testid="light-puzzle" data-solved={solved ? 'true' : 'false'}>
        <p className="light-lead">
          <Lightbulb size={16} /> 不用懂原理：<b>点一下镜子，它就转一个方向</b>。让光从左边出发，拐弯照到最下面的圆形镜片。
        </p>

        <div className="light-stage">
          <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className="light-svg" role="group" aria-label="观测镜光路谜题：三面可旋转的镜子">
            <defs>
              <radialGradient id="lp-sky" cx="50%" cy="38%" r="75%">
                <stop offset="0%" stopColor="#16284a" />
                <stop offset="58%" stopColor="#0a1426" />
                <stop offset="100%" stopColor="#050912" />
              </radialGradient>
              <radialGradient id="lp-lens" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#e9fbff" />
                <stop offset="45%" stopColor="#7edcff" />
                <stop offset="100%" stopColor="#2d7dd2" stopOpacity="0.25" />
              </radialGradient>
              <linearGradient id="lp-mirror" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#b9c8e8" />
                <stop offset="48%" stopColor="#6f819f" />
                <stop offset="100%" stopColor="#d7e8ff" />
              </linearGradient>
              <filter id="lp-glow" x="-60%" y="-60%" width="220%" height="220%">
                <feGaussianBlur stdDeviation="6" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <filter id="lp-soft" x="-80%" y="-80%" width="260%" height="260%">
                <feGaussianBlur stdDeviation="12" />
              </filter>
            </defs>

            {/* Observatory window */}
            <rect x="8" y="6" width={VIEW_W - 16} height={VIEW_H - 12} rx="24" fill="url(#lp-sky)" stroke="rgba(255,255,255,0.10)" />
            {STARS.map((s, i) => (
              <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#cfe6ff" opacity={s.o} />
            ))}

            {/* 5 x 5 glass grid */}
            {Array.from({ length: ROWS * COLS }, (_, i) => {
              const c = i % COLS;
              const r = Math.floor(i / COLS);
              return (
                <rect
                  key={i}
                  x={X0 + c * CELL + 3}
                  y={Y0 + r * CELL + 3}
                  width={CELL - 6}
                  height={CELL - 6}
                  rx="14"
                  fill="rgba(255,255,255,0.025)"
                  stroke="rgba(150,190,255,0.13)"
                  strokeWidth="1"
                />
              );
            })}

            {/* Lens glow when solved */}
            {solved && <circle cx={lensX} cy={lensY} r="70" fill="#7edcff" opacity="0.38" filter="url(#lp-soft)" />}
            {/* Receiver lens */}
            <g className={`light-lens ${solved ? 'lit' : ''}`} data-testid="light-lens">
              <rect x={lensX - 62} y={lensY - 35} width="124" height="70" rx="22" fill="rgba(8,14,26,0.86)" stroke={solved ? '#9ce9ff' : 'rgba(255,255,255,0.16)'} strokeWidth={solved ? 2.4 : 1.5} />
              <circle cx={lensX} cy={lensY} r="22" fill="url(#lp-lens)" opacity={solved ? 1 : 0.55} />
              <circle cx={lensX} cy={lensY} r="29" fill="none" stroke={solved ? '#c8f4ff' : 'rgba(180,210,255,0.35)'} strokeWidth="1.5" strokeDasharray="4 6" />
              <text x={lensX} y={lensY + 58} textAnchor="middle" fontSize="12" fontWeight="700" fill={solved ? '#bfefff' : 'rgba(207,226,255,0.62)'} letterSpacing="1.5">
                {solved ? '镜片已对准 · 相位一' : '接收镜片'}
              </text>
            </g>

            {/* Emitter */}
            <g className="light-emitter">
              <rect x="14" y={py(2.5) - 34} width="42" height="68" rx="14" fill="rgba(8,14,26,0.9)" stroke="rgba(150,200,255,0.35)" />
              <circle cx="35" cy={py(2.5)} r="8" fill="#9ce9ff" filter="url(#lp-glow)" />
              <path d={`M 52 ${py(2.5) - 9} L 64 ${py(2.5)} L 52 ${py(2.5) + 9} Z`} fill="#9ce9ff" opacity="0.85" />
            </g>

            {/* Beam */}
            {beam.points.length > 0 && (
              <g className="light-beam" filter="url(#lp-glow)">
                <polyline points={beamPoints} fill="none" stroke="#7edcff" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" opacity="0.22" />
                <polyline points={beamPoints} fill="none" stroke="#aeeeff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                <polyline points={beamPoints} fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="3 16" className="light-beam-flow" />
              </g>
            )}
            {!solved && (
              <circle cx={endX} cy={endY} r="6" fill="#c8f4ff" opacity="0.85" filter="url(#lp-glow)" />
            )}

            {/* Rotatable mirrors */}
            {MIRRORS.map((m) => {
              const cx = px(m.col + 0.5);
              const cy = py(m.row + 0.5);
              const slash = orientations[m.id];
              const onBeam = beam.points.some((p) => Math.abs(p.x - (m.col + 0.5)) < 0.01 && Math.abs(p.y - (m.row + 0.5)) < 0.01);
              const x1 = mx(cx, cy, slash, -21);
              const y1 = my(cy, slash, -21);
              const x2 = mx(cx, cy, slash, 21);
              const y2 = my(cy, slash, 21);
              return (
                <g
                  key={m.id}
                  className={`light-mirror ${onBeam ? 'on-beam' : ''} ${solved ? 'locked' : ''}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`旋转镜子 ${m.id}，当前方向 ${slash === '/' ? '右上到左下' : '左上到右下'}`}
                  data-testid={`light-mirror-${m.id}`}
                  data-orientation={slash}
                  onClick={() => rotate(m.id)}
                  onKeyDown={(e) => onMirrorKey(e, m.id)}
                >
                  {hintId === m.id && !solved && <circle cx={cx} cy={cy} r="43" className="light-hint-ring" />}
                  <circle cx={cx} cy={cy} r="43" fill="transparent" />
                  <circle cx={cx} cy={cy} r="35" fill="rgba(10,18,34,0.82)" stroke={onBeam ? '#9ce9ff' : 'rgba(160,200,255,0.34)'} strokeWidth={onBeam ? 2.4 : 1.5} />
                  <circle cx={cx} cy={cy} r="35" fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="5" strokeDasharray="2 9" />
                  <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="url(#lp-mirror)" strokeWidth="7" strokeLinecap="round" />
                  <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" opacity="0.72" />
                  <text x={cx + 23} y={cy - 22} textAnchor="middle" fontSize="10.5" fontWeight="800" fill="rgba(210,232,255,0.68)">{m.id}</text>
                </g>
              );
            })}

            {/* Tiny legend */}
            <text x={X0 + 2} y={VIEW_H - 7} fontSize="11" fill="rgba(207,226,255,0.5)">观测镜 · 三面转向镜 · 把光送到底部镜片</text>
            <text x={VIEW_W - X0 - 2} y={VIEW_H - 7} textAnchor="end" fontSize="11" fill="rgba(207,226,255,0.5)">α · 基线现实</text>
          </svg>

          {solved && (
            <div className="light-solved-banner" role="status" data-testid="light-solved-banner">
              <Sparkles size={17} /> 光路接通了！刻度盘亮起：<b>相位一 · 7</b>
            </div>
          )}
        </div>

        <div className="light-steps" aria-label="谜题步骤">
          <span className={turns > 0 ? 'done' : ''}><i>1</i> 点镜子，让它转向</span>
          <span className={turns > 0 ? 'done' : ''}><i>2</i> 看光线跟着拐弯</span>
          <span className={solved ? 'done' : ''}><i>3</i> 光照进最下面的镜片</span>
        </div>

        <div className="light-actions">
          <div className="light-tools">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={showHint}
              disabled={solved}
              data-testid="light-hint"
            >
              <Lightbulb size={15} /> 提示
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setOrientations(START);
                setTurns(0);
                setHintId(null);
                sfx('toggle');
              }}
              disabled={turns === 0 || solved}
              data-testid="light-reset"
            >
              <RotateCcw size={15} /> 重来
            </button>
          </div>
          {solved ? (
            <button type="button" className="btn btn-primary btn-lg" onClick={onClaim} data-testid="light-claim">
              <Sparkles size={16} /> 读取相位一（7）
            </button>
          ) : (
            <span className="light-wait">{hintId ? '点一下发黄光的镜子，让它转个方向。' : '把光送到最下面的镜片，就能读取相位'}</span>
          )}
        </div>
      </div>
    </Modal>
  );
}

/** Mirror endpoints along a diagonal slash centered at (cx, cy). */
function mx(cx: number, _cy: number, slash: MirrorSlash, offset: number): number {
  // "/" goes from bottom-left to top-right: x and y move together.
  // "\" goes from top-left to bottom-right: x moves opposite to y — both use x = cx ± offset.
  return slash === '/' ? cx + offset : cx + offset;
}
function my(cy: number, slash: MirrorSlash, offset: number): number {
  return slash === '/' ? cy - offset : cy + offset;
}
