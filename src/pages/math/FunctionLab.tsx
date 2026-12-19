import { useMemo, useState } from 'react';
import { Play, RotateCcw, Save } from 'lucide-react';
import { LineChart, type ChartSeries } from '../../components/LineChart';
import { SliderRow } from '../../components/ui';
import { useGame } from '../../core/store';
import { AstNode, evaluateAst, parseExpression } from '../../core/math/expression';
import { sampleFunction } from '../../core/math/calculus';
import { formatNumber } from '../../core/format';

const PRESETS = [
  { label: '阻尼振荡', expr: 'sin(x) * exp(-x / 4)', x: [-8, 8], y: [-1.5, 1.5] },
  { label: '三次函数', expr: 'x^3 - 3*x', x: [-3, 3], y: [-6, 6] },
  { label: 'sinc 函数', expr: 'sin(x) / x', x: [-12, 12], y: [-0.6, 1.2] },
  { label: '钟形曲线', expr: '1 / (1 + x^2)', x: [-6, 6], y: [-0.2, 1.2] },
  { label: '绝对值', expr: 'abs(x)', x: [-5, 5], y: [-1, 6] },
  { label: '双曲正切', expr: 'tanh(x)', x: [-5, 5], y: [-1.5, 1.5] },
];

const DEFAULTS = { expr: PRESETS[0].expr, xMin: -8, xMax: 8, yMin: -1.5, yMax: 1.5 };

export default function FunctionLab() {
  const { state, recordExperiment, recordFlag } = useGame();
  const [expr, setExpr] = useState(DEFAULTS.expr);
  const [xMin, setXMin] = useState(DEFAULTS.xMin);
  const [xMax, setXMax] = useState(DEFAULTS.xMax);
  const [yMin, setYMin] = useState(DEFAULTS.yMin);
  const [yMax, setYMax] = useState(DEFAULTS.yMax);

  const compiled = useMemo(() => {
    try {
      const ast: AstNode = parseExpression(expr);
      const fn = (x: number) => evaluateAst(ast, { x });
      return { ast, fn, error: null as string | null };
    } catch (e) {
      return { ast: null, fn: null, error: e instanceof Error ? e.message : '表达式无效' };
    }
  }, [expr]);

  const points = useMemo(() => {
    if (!compiled.fn) return [];
    return sampleFunction(compiled.fn, xMin, xMax, 560);
  }, [compiled, xMin, xMax]);

  const series: ChartSeries[] = [{ label: `f(x) = ${expr}`, color: '#5b8def', points }];
  const validPoints = points.filter((p) => Number.isFinite(p.y));
  const yValues = validPoints.map((p) => p.y);
  const yLow = yValues.length ? Math.min(...yValues) : NaN;
  const yHigh = yValues.length ? Math.max(...yValues) : NaN;

  const sampleMark = useMemo(() => {
    if (!compiled.fn) return null;
    const x0 = 1;
    try {
      const y = compiled.fn(x0);
      if (!Number.isFinite(y) || y < yMin || y > yMax) return null;
      return { x: x0, y, color: '#5b8def', label: `f(1) = ${formatNumber(y, 4)}` };
    } catch {
      return null;
    }
  }, [compiled, yMin, yMax]);

  const reset = () => {
    setExpr(DEFAULTS.expr);
    setXMin(DEFAULTS.xMin);
    setXMax(DEFAULTS.xMax);
    setYMin(DEFAULTS.yMin);
    setYMax(DEFAULTS.yMax);
  };

  const record = () => {
    if (!compiled.fn) return;
    recordExperiment({
      lab: 'math',
      title: `函数可视化 · ${expr}`,
      summary: `在 x ∈ [${xMin}, ${xMax}]、y ∈ [${yMin}, ${yMax}] 的观察窗内对 f(x) = ${expr} 采样 560 个点。${Number.isFinite(yLow) ? `窗口内最小采样值 ${formatNumber(yLow, 5)}，最大采样值 ${formatNumber(yHigh, 5)}。` : ''}`,
      params: { 表达式: expr, x最小: xMin, x最大: xMax, y最小: yMin, y最大: yMax },
      result: '函数曲线已计算并绘制，可调整表达式与观察窗口后重新比较。',
      xpKey: 'math:function',
      xp: 10,
    });
    recordFlag('math.boot');
  };

  return (
    <div className="lab-grid lab-grid-side">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>函数可视化</h2>
            <p>输入表达式，实时计算并绘制。支持 <code>+ − × ÷ ^</code>、括号、隐式乘法（如 <code>2x</code>）以及 sin、cos、tan、exp、ln、log、sqrt、abs、min、max 等函数。</p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>
            <RotateCcw size={14} /> 重置
          </button>
        </div>
        <label className="field">
          <span>f(x) =</span>
          <input
            className={`input input-mono ${compiled.error ? 'input-error' : ''}`}
            value={expr}
            onChange={(e) => setExpr(e.target.value)}
            spellCheck={false}
            autoCapitalize="off"
            aria-invalid={Boolean(compiled.error)}
            data-testid="math-expression"
          />
        </label>
        {compiled.error && (
          <div className="inline-error" role="alert">
            表达式错误：{compiled.error}
          </div>
        )}
        <div className="preset-row">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              className={`chip-btn ${expr === p.expr ? 'active' : ''}`}
              onClick={() => {
                setExpr(p.expr);
                setXMin(p.x[0]);
                setXMax(p.x[1]);
                setYMin(p.y[0]);
                setYMax(p.y[1]);
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="control-grid">
          <SliderRow label="x 下限" value={xMin} min={-20} max={xMax - 0.5} step={0.5} onChange={setXMin} />
          <SliderRow label="x 上限" value={xMax} min={xMin + 0.5} max={20} step={0.5} onChange={setXMax} />
          <SliderRow label="y 下限" value={yMin} min={-20} max={yMax - 0.5} step={0.5} onChange={setYMin} />
          <SliderRow label="y 上限" value={yMax} min={yMin + 0.5} max={20} step={0.5} onChange={setYMax} />
        </div>
        <div className="callout">
          <b>观察提示</b>
          <span>把 <code>sin(x) / x</code> 的 x 范围缩到 0 附近，会发生什么？改变 y 范围只会改变“窗口”，不会改变函数本身。</span>
        </div>
      </section>
      <section className="panel panel-chart">
        <div className="chart-panel-head">
          <div>
            <h2>实时图像</h2>
            <p>拖动或点击图像可查看坐标；触屏上也可左右滑动取样。</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={record} disabled={Boolean(compiled.error)} data-testid="math-record">
            <Save size={15} /> 记录本次观察
          </button>
        </div>
        <LineChart
          series={series}
          xDomain={[xMin, xMax]}
          yDomain={[yMin, yMax]}
          xLabel="x"
          yLabel="f(x)"
          markers={sampleMark ? [sampleMark] : []}
          testId="function-chart"
        />
        <div className="readout-row">
          <div>
            <span>窗口内采样点</span>
            <b>{validPoints.length} / {points.length}</b>
          </div>
          <div>
            <span>采样最小值</span>
            <b>{Number.isFinite(yLow) ? formatNumber(yLow, 5) : '—'}</b>
          </div>
          <div>
            <span>采样最大值</span>
            <b>{Number.isFinite(yHigh) ? formatNumber(yHigh, 5) : '—'}</b>
          </div>
          <div>
            <span>当前记录状态</span>
            <b>{state.progress.flags['math.boot'] ? '已校准' : '待记录'}</b>
          </div>
        </div>
        <p className="fine-print">
          <Play size={12} /> 图像由 560 个真实采样点连线而成；采样点均为代入表达式后的计算结果。
        </p>
      </section>
    </div>
  );
}
