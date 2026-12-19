import { useEffect, useMemo, useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { LineChart, type ChartSeries } from '../../components/LineChart';
import { SliderRow } from '../../components/ui';
import { useGame } from '../../core/store';
import { analyzeSequence } from '../../core/math/experiments';
import { formatNumber } from '../../core/format';

const PRESETS = [
  { label: '黄金比 · 1 + 1/a', expr: '1 + 1 / a', a0: 1 },
  { label: '牛顿迭代 · √2', expr: 'a / 2 + 1 / a', a0: 1 },
  { label: 'Logistic · 混沌', expr: '3.9 * a * (1 - a)', a0: 0.37 },
  { label: '调和级数 · 发散', expr: 'a + 1 / (n + 1)', a0: 0 },
  { label: '衰减 · 0.5a', expr: '0.5 * a', a0: 8 },
  { label: '周期振荡', expr: '1 - a', a0: 0.2 },
];

const CLASS_TONE: Record<string, string> = {
  convergent: 'success',
  divergent: 'danger',
  periodic: 'violet',
  unsettled: 'warn',
  invalid: 'default',
};

export default function SequencesLab() {
  const { recordExperiment, recordFlag } = useGame();
  const [expr, setExpr] = useState(PRESETS[0].expr);
  const [a0, setA0] = useState(1);
  const [count, setCount] = useState(36);

  const result = useMemo(() => analyzeSequence(expr, a0, count), [expr, a0, count]);

  useEffect(() => {
    if (result.classification === 'convergent' || result.classification === 'divergent' || result.classification === 'periodic') {
      recordFlag('math.sequence');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result.classification]);

  const series: ChartSeries[] = useMemo(() => {
    if (result.terms.length === 0) return [];
    const pts = result.terms.map((y, i) => ({ x: i, y }));
    const out: ChartSeries[] = [{ label: 'aₙ', color: '#5b8def', points: pts, width: 2.2 }];
    if (result.classification === 'convergent' && result.estimate !== null) {
      const xMax = Math.max(1, result.terms.length - 1);
      out.push({
        label: `估计极限 ≈ ${formatNumber(result.estimate, 7)}`,
        color: '#30c27a',
        points: [
          { x: 0, y: result.estimate },
          { x: xMax, y: result.estimate },
        ],
        dashed: true,
        width: 1.8,
      });
    }
    return out;
  }, [result]);

  const reset = () => {
    setExpr(PRESETS[0].expr);
    setA0(1);
    setCount(36);
  };

  const record = () => {
    if (result.classification === 'invalid') return;
    recordExperiment({
      lab: 'math',
      title: `数列递推 · ${expr}`,
      summary: `递推式 aₙ₊₁ = f(aₙ, n)，a₀ = ${a0}，共计算 ${Math.max(0, result.terms.length - 1)} 次迭代。分类：${result.label}${result.estimate !== null ? `，数值估计 ${formatNumber(result.estimate, 9)}` : ''}。`,
      params: { 递推式: expr, a0, 项数: result.terms.length - 1, 分类: result.classification },
      result: result.error ?? result.label,
      xpKey: 'math:sequence-tool',
      xp: 10,
    });
  };

  return (
    <div className="lab-grid lab-grid-side">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>数列与递推</h2>
            <p>给定初始项 a₀ 和递推式，逐项计算并观察走向：收敛、周期振荡、发散，或尚未稳定。</p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>
            <RotateCcw size={14} /> 重置
          </button>
        </div>
        <label className="field">
          <span>aₙ₊₁ =（变量：a 为当前项，n 为从 0 开始的项号）</span>
          <input className={`input input-mono ${result.error ? 'input-error' : ''}`} value={expr} onChange={(e) => setExpr(e.target.value)} spellCheck={false} data-testid="sequence-expression" />
        </label>
        {result.error && <div className="inline-error" role="alert">{result.error}</div>}
        <div className="preset-row">
          {PRESETS.map((p) => (
            <button key={p.label} type="button" className={`chip-btn ${expr === p.expr ? 'active' : ''}`} onClick={() => { setExpr(p.expr); setA0(p.a0); }}>
              {p.label}
            </button>
          ))}
        </div>
        <div className="control-grid">
          <SliderRow label="初始项 a₀" value={a0} min={-5} max={5} step={0.05} onChange={setA0} testId="sequence-a0" />
          <SliderRow label="迭代项数" value={count} min={5} max={160} step={1} onChange={(v) => setCount(Math.round(v))} testId="sequence-count" />
        </div>
        <div className={`limit-verdict verdict-${result.classification}`} data-testid="sequence-verdict">
          <div className="eyebrow">数值分类 · {result.terms.length - 1} 次迭代</div>
          <div className="verdict-main">{result.label}</div>
          <div className="verdict-sub">
            {result.classification === 'convergent' && result.estimate !== null
              ? `末项 = ${formatNumber(result.estimate, 9)}；最后一步差值 = ${formatNumber(result.differences[result.differences.length - 1] ?? 0, 4)}`
              : result.classification === 'periodic'
                ? `末段数值在 ${result.period} 个簇之间循环；完整周期需结合递推式确认。`
                : result.classification === 'divergent'
                  ? '项值持续增大、越过可表示范围，或振荡幅度不断扩张。'
                  : '数值尚未稳定。增加项数，或换一个初始值再观察。'}
          </div>
        </div>
        <div className="callout">
          <b>小提示</b>
          <span>试试 Logistic 递推 <code>3.9 * a * (1 - a)</code>：它既不收敛，也不发散，而是在有界区间内持续变化。这与「发散」不是一回事。</span>
        </div>
      </section>
      <section className="panel panel-chart">
        <div className="chart-panel-head">
          <div>
            <h2>项值分布</h2>
            <p>横轴为项号 n，纵轴为 aₙ。点击或滑动图像可读取具体项值。</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={record} disabled={result.classification === 'invalid'} data-testid="sequence-record">
            <Save size={15} /> 记录本次观察
          </button>
        </div>
        <LineChart series={series} xDomain={[0, Math.max(1, result.terms.length - 1)]} yDomain="auto" xLabel="项号 n" yLabel="aₙ" testId="sequence-chart" />
        <h3 className="minor-title">前 12 项</h3>
        <div className="term-grid">
          {result.terms.slice(0, 12).map((t, i) => (
            <div key={i}>
              <span>a<sub>{i}</sub></span>
              <b>{formatNumber(t, 6)}</b>
            </div>
          ))}
        </div>
        <h3 className="minor-title">最后 8 项</h3>
        <div className="term-grid">
          {result.terms.slice(-8).map((t, i) => (
            <div key={i}>
              <span>a<sub>{Math.max(0, result.terms.length - 8 + i)}</sub></span>
              <b>{formatNumber(t, 6)}</b>
            </div>
          ))}
        </div>
        <span className={`badge badge-${CLASS_TONE[result.classification] ?? 'default'} sr-only`}>{result.label}</span>
      </section>
    </div>
  );
}
