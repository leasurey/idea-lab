import { useMemo, useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { LineChart, type ChartSeries } from '../../components/LineChart';
import { SliderRow } from '../../components/ui';
import { useGame } from '../../core/store';
import { evaluateAst, parseExpression } from '../../core/math/expression';
import { probeLimit } from '../../core/math/calculus';
import { formatNumber } from '../../core/format';

const PRESETS = [
  { label: 'sin(x) / x，x→0', expr: 'sin(x) / x', a: 0 },
  { label: '(x²−1)/(x−1)，x→1', expr: '(x^2 - 1) / (x - 1)', a: 1 },
  { label: '1/x，x→0', expr: '1 / x', a: 0 },
  { label: 'sin(1/x)，x→0', expr: 'sin(1 / x)', a: 0 },
  { label: 'x·ln(x)，x→0⁺', expr: 'x * ln(x)', a: 0 },
];

const SIDE_LABEL = { left: '左极限 x → a⁻', right: '右极限 x → a⁺', both: '双侧极限 x → a' } as const;

export default function LimitsLab() {
  const { recordExperiment } = useGame();
  const [expr, setExpr] = useState(PRESETS[0].expr);
  const [a, setA] = useState(0);
  const [side, setSide] = useState<'left' | 'right' | 'both'>('both');

  const parsed = useMemo(() => {
    try {
      const ast = parseExpression(expr);
      const fn = (x: number) => evaluateAst(ast, { x });
      fn(0.123);
      return { fn, error: null as string | null };
    } catch (e) {
      return { fn: null, error: e instanceof Error ? e.message : '表达式无效' };
    }
  }, [expr]);

  const result = useMemo(() => {
    if (!parsed.fn) return null;
    try {
      return probeLimit(expr, a, side);
    } catch (e) {
      return null;
    }
  }, [expr, a, side, parsed.fn]);

  const { series, yDomain } = useMemo(() => {
    if (!parsed.fn) return { series: [] as ChartSeries[], yDomain: [-2, 2] as [number, number] };
    const span = 1.8;
    const N = 260;
    const gap = 0.004;
    const makePts = (from: number, to: number) => {
      const pts: { x: number; y: number }[] = [];
      for (let i = 0; i <= N; i++) {
        const x = from + ((to - from) * i) / N;
        try {
          const y = parsed.fn!(x);
          pts.push({ x, y: Number.isFinite(y) ? y : NaN });
        } catch {
          pts.push({ x, y: NaN });
        }
      }
      return pts;
    };
    const leftPts = makePts(a - span, a - gap);
    const rightPts = makePts(a + gap, a + span);
    const s: ChartSeries[] = [
      { label: 'f(x)', color: '#8b98ad', points: [...leftPts, ...rightPts], dashed: true, width: 1.5 },
    ];
    if (side === 'left' || side === 'both') s.push({ label: '左趋近', color: '#5b8def', points: leftPts, width: 2.7 });
    if (side === 'right' || side === 'both') s.push({ label: '右趋近', color: '#f472b6', points: rightPts, width: 2.7 });
    // Robust y-window from central quantiles to keep poles readable.
    const ys = [...leftPts, ...rightPts]
      .map((p) => p.y)
      .filter((y) => Number.isFinite(y))
      .map((y) => Math.abs(y))
      .sort((x, y) => x - y);
    const q = ys.length ? ys[Math.min(ys.length - 1, Math.floor(ys.length * 0.82))] : 2;
    const cap = Math.max(1.5, Math.min(1000, q * 1.35));
    return { series: s, yDomain: [-cap, cap] as [number, number] };
  }, [parsed.fn, a, side]);

  const reset = () => {
    setExpr(PRESETS[0].expr);
    setA(0);
    setSide('both');
  };

  const record = () => {
    if (!parsed.fn || !result) return;
    recordExperiment({
      lab: 'math',
      title: `极限观察 · ${expr}，x→${a}`,
      summary: `从 ${side === 'both' ? '左右两侧' : side === 'left' ? '左侧' : '右侧'}以 10⁻¹ 到 10⁻⁸ 的步长逼近 a = ${a}。数值探查结论：${result.label}。`,
      params: { 表达式: expr, 趋近点: a, 方向: side, 数值估计: result.estimate ?? '无' },
      result: result.label,
      xpKey: 'math:limit',
      xp: 10,
    });
  };

  return (
    <div className="lab-grid lab-grid-side">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>极限探针</h2>
            <p>让 x 从指定方向一步步逼近 a，观察函数值是否稳定靠近某个数。这里给出的是数值证据，不是严格证明。</p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>
            <RotateCcw size={14} /> 重置
          </button>
        </div>
        <label className="field">
          <span>f(x) =</span>
          <input className={`input input-mono ${parsed.error ? 'input-error' : ''}`} value={expr} onChange={(e) => setExpr(e.target.value)} spellCheck={false} data-testid="limit-expression" />
        </label>
        {parsed.error && <div className="inline-error" role="alert">{parsed.error}</div>}
        <div className="preset-row">
          {PRESETS.map((p) => (
            <button key={p.label} type="button" className={`chip-btn ${expr === p.expr && a === p.a ? 'active' : ''}`} onClick={() => { setExpr(p.expr); setA(p.a); }}>
              {p.label}
            </button>
          ))}
        </div>
        <div className="two-col">
          <SliderRow label="趋近点 a" value={a} min={-6} max={6} step={0.25} onChange={setA} testId="limit-a" />
          <div className="field">
            <span>逼近方向</span>
            <div className="segmented" role="radiogroup" aria-label="逼近方向">
              <button type="button" role="radio" aria-checked={side === 'left'} className={side === 'left' ? 'active' : ''} onClick={() => setSide('left')}>左侧</button>
              <button type="button" role="radio" aria-checked={side === 'both'} className={side === 'both' ? 'active' : ''} onClick={() => setSide('both')}>双侧</button>
              <button type="button" role="radio" aria-checked={side === 'right'} className={side === 'right' ? 'active' : ''} onClick={() => setSide('right')}>右侧</button>
            </div>
          </div>
        </div>
        <div className={`limit-verdict verdict-${result?.behavior ?? 'undefined'}`} data-testid="limit-verdict">
          <div className="eyebrow">{SIDE_LABEL[side]}</div>
          <div className="verdict-main">{parsed.error ? '修正表达式后开始探查' : result?.label ?? '无法计算'}</div>
          <div className="verdict-sub">
            {result?.estimate !== null && result?.estimate !== undefined
              ? `最近一次逼近值：${formatNumber(result.estimate, 9)}（仅为数值估计）`
              : '函数可能在趋近点附近发散、振荡或未定义。'}
          </div>
        </div>
        <div className="callout">
          <b>怎么读</b>
          <span>左、右极限都存在且相等，双侧极限才存在。对于 <code>sin(1/x)</code>，数值采样会给出提示，但严格结论仍需数学证明。</span>
        </div>
      </section>
      <section className="panel panel-chart">
        <div className="chart-panel-head">
          <div>
            <h2>趋近过程</h2>
            <p>a = {formatNumber(a, 4)} 附近留有一条很窄的空隙，避免把不连续点或未定义点直接连起来。</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={record} disabled={!result || Boolean(parsed.error)} data-testid="limit-record">
            <Save size={15} /> 记录本次观察
          </button>
        </div>
        <LineChart series={series} xDomain={[a - 1.8, a + 1.8]} yDomain={yDomain} xLabel="x" yLabel="f(x)" testId="limit-chart" />
        <h3 className="minor-title">数值探针表</h3>
        <div className="table-scroll">
          <table className="data-table mono-table">
            <thead>
              <tr>
                <th>步长 h</th>
                <th>x</th>
                <th>f(x)</th>
              </tr>
            </thead>
            <tbody>
              {(result?.rows ?? []).map((row, i) => (
                <tr key={i}>
                  <td>{row.h > 0 ? '+' : '−'}{Math.abs(row.h).toExponential(0)}</td>
                  <td>{formatNumber(row.x, 10)}</td>
                  <td>{row.value === null ? '未定义 / 非有限' : formatNumber(row.value, 10)}</td>
                </tr>
              ))}
              {(!result || result.rows.length === 0) && (
                <tr>
                  <td colSpan={3}>暂无数据</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
