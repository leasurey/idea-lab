import { useEffect, useMemo, useState } from 'react';
import { Pause, Play, RotateCcw, Save, ScanLine } from 'lucide-react';
import { LineChart, type ChartSeries } from '../../components/LineChart';
import { BifurcationCanvas } from '../../components/BifurcationCanvas';
import { SliderRow } from '../../components/ui';
import { useGame } from '../../core/store';
import { runLogistic } from '../../core/math/experiments';
import { formatNumber } from '../../core/format';

const DEFAULTS = { r: 3.9, x0: 0.37, steps: 140 };

export default function ChaosLab() {
  const { recordExperiment, recordFlag, toast } = useGame();
  const [r, setR] = useState(DEFAULTS.r);
  const [x0, setX0] = useState(DEFAULTS.x0);
  const [steps, setSteps] = useState(DEFAULTS.steps);
  const [running, setRunning] = useState(false);

  const result = useMemo(() => runLogistic({ r, x0, steps }), [r, x0, steps]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setR((prev) => {
        const next = Math.round((prev + 0.005) * 1000) / 1000;
        return next >= 4 ? 4 : next;
      });
    }, 65);
    return () => window.clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (running && r >= 4) setRunning(false);
  }, [running, r]);

  useEffect(() => {
    if (result.bounded && Number.isFinite(result.lyapunov) && result.lyapunov > 0.05 && steps >= 80) {
      recordFlag('math.chaos');
    }
    if (result.period === 3 && r >= 3.82 && r <= 3.86) {
      recordFlag('math.window');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result.bounded, result.lyapunov, result.period, r, steps]);

  const series: ChartSeries[] = useMemo(() => {
    const limit = Math.min(steps, 60);
    const a = result.trajectory.filter((p) => p.n <= limit).map((p) => ({ x: p.n, y: p.x }));
    const b = result.twin.filter((p) => p.n <= limit).map((p) => ({ x: p.n, y: p.x }));
    return [
      { label: '轨迹 xₙ（初值 x₀）', color: '#5b8def', points: a, width: 2.6 },
      { label: '孪生轨迹（初值 x₀ + 10⁻⁹）', color: '#f472b6', points: b, dashed: true, width: 2 },
    ];
  }, [result, steps]);

  const lastA = result.trajectory[result.trajectory.length - 1]?.x ?? NaN;
  const lastB = result.twin[result.twin.length - 1]?.x ?? NaN;

  const reset = () => {
    setRunning(false);
    setR(DEFAULTS.r);
    setX0(DEFAULTS.x0);
    setSteps(DEFAULTS.steps);
  };

  const record = () => {
    recordExperiment({
      lab: 'math',
      title: `Logistic 混沌 · r=${r.toFixed(3)}`,
      summary: `xₙ₊₁ = r·xₙ·(1−xₙ)，r = ${r}，x₀ = ${x0}，迭代 ${steps} 步。系统状态：${result.regime}；李雅普诺夫指数 λ ≈ ${formatNumber(result.lyapunov, 5)}；周期检测：${result.periodLabel}${result.divergenceAt !== null ? `；两条初值相差 10⁻⁹ 的轨迹在第 ${result.divergenceAt} 步时差超过 0.05` : ''}。`,
      params: { r, x0, 迭代步数: steps, 李雅普诺夫指数: Number.isFinite(result.lyapunov) ? Number(result.lyapunov.toFixed(6)) : 'NaN', 周期: result.period ?? '未检测到' },
      result: result.regime,
      xpKey: 'math:chaos-tool',
      xp: 12,
    });
  };

  const scan = () => {
    if (running) {
      setRunning(false);
      return;
    }
    if (r >= 4) setR(2.5);
    setSteps((s) => Math.max(100, s));
    setRunning(true);
    toast('正在扫描 r：2.5 → 4.0。随时可以暂停。', 'info');
  };

  return (
    <div className="chaos-layout">
      <div className="lab-grid lab-grid-side">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Logistic Map · 混沌实验</h2>
              <p>
                最简的非线性人口模型：<code>xₙ₊₁ = r · xₙ · (1 − xₙ)</code>。只改一个参数 r，系统会从稳定走向倍周期，再走向混沌。
              </p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>
              <RotateCcw size={14} /> 重置
            </button>
          </div>
          <div className="scan-bar">
            <button type="button" className={`btn ${running ? 'btn-ghost' : 'btn-primary'}`} onClick={scan} data-testid="chaos-scan">
              {running ? <Pause size={15} /> : <Play size={15} />}
              {running ? '暂停扫描' : '运行扫描'}
            </button>
            <div className="scan-progress" aria-hidden="true">
              <span style={{ width: `${Math.max(0, Math.min(100, ((r - 2.5) / 1.5) * 100))}%` }} />
            </div>
            <span className="scan-label">
              <ScanLine size={14} /> r = {r.toFixed(3)}
            </span>
          </div>
          <div className="control-grid">
            <SliderRow label="增长率 r" value={r} min={2.5} max={4} step={0.001} onChange={(v) => { setRunning(false); setR(v); }} hint="2.5 → 4.0" testId="chaos-r" />
            <SliderRow label="初始值 x₀" value={x0} min={0.01} max={0.99} step={0.01} onChange={setX0} hint="0 与 1 是不动点" testId="chaos-x0" />
            <SliderRow label="迭代步数" value={steps} min={40} max={400} step={5} onChange={(v) => setSteps(Math.round(v))} hint="步数越多，末段越接近吸引子" testId="chaos-steps" />
          </div>
          <div className="chaos-metrics" data-testid="chaos-metrics">
            <div className={`metric-card tone-${result.bounded && result.lyapunov > 0 && result.period === null ? 'chaos' : result.period !== null ? 'periodic' : 'stable'}`}>
              <span>系统状态</span>
              <b>{result.regime}</b>
            </div>
            <div className="metric-card">
              <span>李雅普诺夫指数 λ</span>
              <b className={result.lyapunov > 0 ? 'text-rose' : 'text-green'} data-testid="chaos-lyapunov">{Number.isFinite(result.lyapunov) ? result.lyapunov.toFixed(4) : '—'}</b>
              <small>{result.lyapunov > 0 ? 'λ > 0：邻近轨道指数分离' : 'λ < 0：邻近轨道相互靠近'}</small>
            </div>
            <div className="metric-card">
              <span>末段周期检测</span>
              <b data-testid="chaos-period">{result.periodLabel}</b>
              <small>对最后 {result.finalValues.length} 个值聚类</small>
            </div>
            <div className="metric-card">
              <span>敏感性分歧</span>
              <b>{result.divergenceAt !== null ? `第 ${result.divergenceAt} 步 > 0.05` : '尚未超过 0.05'}</b>
              <small>末步差 |x − x′| = {formatNumber(Math.abs(lastA - lastB), 4)}</small>
            </div>
          </div>
          <div className="callout">
            <b>它不是随机数</b>
            <span>给定相同的 r 和 x₀，结果完全确定、可以重放。混沌来自对初值的极端敏感：相差 10⁻⁹ 的两个起点，在若干步后走向完全不同的数值。</span>
          </div>
          <div className="btn-row">
            <button type="button" className="btn btn-primary" onClick={record} data-testid="chaos-record">
              <Save size={15} /> 记录本次观察
            </button>
          </div>
        </section>
        <section className="panel panel-chart">
          <div className="chart-panel-head">
            <div>
              <h2>两条几乎相同的轨迹</h2>
              <p>前 {Math.min(steps, 60)} 步，实线与虚线分别从 x₀ 和 x₀ + 10⁻⁹ 出发。</p>
            </div>
          </div>
          <LineChart series={series} xDomain={[0, Math.min(steps, 60)]} yDomain={[0, 1]} xLabel="迭代步数 n" yLabel="xₙ" testId="chaos-timeseries" />
          <div className="readout-row">
            <div><span>第 {steps} 步 · xₙ</span><b>{formatNumber(lastA, 6)}</b></div>
            <div><span>第 {steps} 步 · 孪生 x′ₙ</span><b>{formatNumber(lastB, 6)}</b></div>
            <div><span>r = 3.83 附近</span><b>{result.period === 3 ? '已进入周期 3 窗口' : '寻找周期窗口'}</b></div>
          </div>
        </section>
      </div>
      <section className="panel bifurcation-panel">
        <div className="chart-panel-head">
          <div>
            <h2>完整分岔图</h2>
            <p>横轴 r 从 2.5 到 4.0，纵轴为长期迭代后的取值。靠近 3.57 的位置，一条曲线分裂成 2、4、8……然后碎成混沌；在混沌中又会出现短暂的周期窗口。</p>
          </div>
        </div>
        <BifurcationCanvas
          rMin={2.5}
          rMax={4}
          rValue={r}
          accent="#5b8def"
          onPick={(next) => {
            setRunning(false);
            setR(next);
          }}
        />
        <div className="chaos-jumps">
          <button type="button" className="chip-btn" onClick={() => { setRunning(false); setR(3.2); }}>r = 3.20 · 周期 2</button>
          <button type="button" className="chip-btn" onClick={() => { setRunning(false); setR(3.5); }}>r = 3.50 · 周期 4</button>
          <button type="button" className="chip-btn" onClick={() => { setRunning(false); setR(3.5699); }}>r = 3.5699 · 临界</button>
          <button type="button" className="chip-btn" onClick={() => { setRunning(false); setR(3.83); }}>r = 3.83 · 周期 3 窗口</button>
          <button type="button" className="chip-btn" onClick={() => { setRunning(false); setR(3.9); }}>r = 3.90 · 混沌</button>
        </div>
      </section>
    </div>
  );
}
