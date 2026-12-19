import { useEffect, useMemo, useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { LineChart, type ChartSeries } from '../../components/LineChart';
import { SliderRow } from '../../components/ui';
import { useGame } from '../../core/store';
import { compileDerivatives, sampleFunction } from '../../core/math/calculus';
import { formatNumber } from '../../core/format';

const COLORS = ['#5b8def', '#f472b6', '#30c27a', '#f5a524', '#a78bfa'];
const ORDINALS = ['f', "f'", "f''", "f'''", "f⁗", 'f⁵'];
const PRESETS = ['x * sin(x)', 'x^3 - 3*x', 'sin(x) * exp(-x / 4)', 'exp(x) / (1 + x^2)', 'ln(1 + x^2)'];

export default function DerivativeLab() {
  const { recordExperiment, recordFlag } = useGame();
  const [expr, setExpr] = useState('x * sin(x)');
  const [order, setOrder] = useState(2);
  const [showAll, setShowAll] = useState(true);
  const [x0, setX0] = useState(1.2);
  const [xMin, setXMin] = useState(-6);
  const [xMax, setXMax] = useState(6);
  const [yMin, setYMin] = useState(-10);
  const [yMax, setYMax] = useState(10);

  const compiled = useMemo(() => {
    try {
      const layers = compileDerivatives(expr, order, 'x');
      return { layers, error: null as string | null };
    } catch (e) {
      return { layers: null, error: e instanceof Error ? e.message : '无法求导' };
    }
  }, [expr, order]);

  useEffect(() => {
    if (compiled.layers && order >= 3) recordFlag('math.derivative');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compiled.layers, order]);

  const series: ChartSeries[] = useMemo(() => {
    if (!compiled.layers) return [];
    const layers = showAll ? compiled.layers : [compiled.layers[compiled.layers.length - 1]];
    return layers.map((layer, idx) => {
      const realIndex = showAll ? idx : compiled.layers.length - 1;
      const pts = sampleFunction((x) => layer.fn({ x }), xMin, xMax, 520);
      return {
        label: `${ORDINALS[realIndex] ?? `f⁽${realIndex}⁾`}(x)`,
        color: COLORS[realIndex % COLORS.length],
        points: pts,
        dashed: realIndex !== 0,
        width: realIndex === 0 ? 2.7 : 2.1,
      };
    });
  }, [compiled.layers, showAll, xMin, xMax]);

  const values = useMemo(() => {
    if (!compiled.layers) return [];
    return compiled.layers.map((layer) => {
      try {
        return layer.fn({ x: x0 });
      } catch {
        return NaN;
      }
    });
  }, [compiled.layers, x0]);

  const reset = () => {
    setExpr('x * sin(x)');
    setOrder(2);
    setShowAll(true);
    setX0(1.2);
    setXMin(-6);
    setXMax(6);
    setYMin(-10);
    setYMax(10);
  };

  const record = () => {
    if (!compiled.layers) return;
    const top = compiled.layers[compiled.layers.length - 1];
    recordExperiment({
      lab: 'math',
      title: `连续求导 ${order} 阶 · ${expr}`,
      summary: `对 f(x) = ${expr} 连续应用 ${order} 次符号求导。最高阶表达式：${top.expr}。在 x₀ = ${x0} 处，各阶导数值依次为 ${values.map((v) => formatNumber(v, 6)).join('、')}。`,
      params: { 原函数: expr, 阶数: order, x0, 显示范围: `[${xMin}, ${xMax}]` },
      result: `${ORDINALS[order] ?? `f⁽${order}⁾`}(x) = ${top.expr}`,
      xpKey: 'math:derivative',
      xp: 12,
    });
  };

  return (
    <div className="lab-grid lab-grid-side">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>连续求导仪</h2>
            <p>对同一个函数连续求导 0–4 阶。这里使用符号求导（和、积、商、幂与链式法则），不是预先画好的曲线。</p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>
            <RotateCcw size={14} /> 重置
          </button>
        </div>
        <label className="field">
          <span>f(x) =</span>
          <input className={`input input-mono ${compiled.error ? 'input-error' : ''}`} value={expr} onChange={(e) => setExpr(e.target.value)} spellCheck={false} data-testid="derivative-expression" />
        </label>
        {compiled.error && <div className="inline-error" role="alert">{compiled.error}</div>}
        <div className="preset-row">
          {PRESETS.map((p) => (
            <button key={p} type="button" className={`chip-btn ${expr === p ? 'active' : ''}`} onClick={() => setExpr(p)}>
              {p}
            </button>
          ))}
        </div>
        <div className="field">
          <span>求导阶数</span>
          <div className="segmented order-segment" role="radiogroup" aria-label="求导阶数">
            {[0, 1, 2, 3, 4].map((o) => (
              <button key={o} type="button" role="radio" aria-checked={order === o} className={order === o ? 'active' : ''} onClick={() => setOrder(o)} data-testid={`deriv-order-${o}`}>
                {ORDINALS[o]}
                {o > 0 ? ` · ${o} 阶` : ' · 原函数'}
              </button>
            ))}
          </div>
        </div>
        <div className="formula-stack" data-testid="derivative-formulas">
          {compiled.layers ? (
            compiled.layers.map((layer, i) => (
              <div key={i} className={`formula-row ${i === order ? 'highlight' : ''}`}>
                <span style={{ background: COLORS[i % COLORS.length] }}>{ORDINALS[i] ?? `f⁽${i}⁾`}</span>
                <code>{layer.expr}</code>
              </div>
            ))
          ) : (
            <p className="fine-print">修正表达式后将显示各阶导数。</p>
          )}
        </div>
        <div className="control-grid">
          <SliderRow label="求值点 x₀" value={x0} min={-8} max={8} step={0.05} onChange={setX0} />
          <SliderRow label="图像 x 下限" value={xMin} min={-12} max={xMax - 1} step={0.5} onChange={(v) => { setXMin(v); if (x0 < v) setX0(v); }} />
          <SliderRow label="图像 x 上限" value={xMax} min={xMin + 1} max={12} step={0.5} onChange={(v) => { setXMax(v); if (x0 > v) setX0(v); }} />
          <SliderRow label="图像 y 下限" value={yMin} min={-50} max={yMax - 1} step={1} onChange={setYMin} />
          <SliderRow label="图像 y 上限" value={yMax} min={yMin + 1} max={50} step={1} onChange={setYMax} />
        </div>
      </section>
      <section className="panel panel-chart">
        <div className="chart-panel-head">
          <div>
            <h2>函数与各阶导数</h2>
            <p>实线是原函数，虚线是导数；阶数越高，曲线刻画的是越低一层的“变化趋势”。</p>
          </div>
          <div className="btn-row">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowAll((v) => !v)}>
              {showAll ? '仅显示最高阶' : '显示全部阶'}
            </button>
            <button type="button" className="btn btn-primary" onClick={record} disabled={!compiled.layers} data-testid="derivative-record">
              <Save size={15} /> 记录本次观察
            </button>
          </div>
        </div>
        <LineChart series={series} xDomain={[xMin, xMax]} yDomain={[yMin, yMax]} xLabel="x" yLabel="函数值" testId="derivative-chart" />
        <div className="deriv-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>阶数</th>
                <th>在 x₀ = {formatNumber(x0, 4)} 处的值</th>
                <th>表达式</th>
              </tr>
            </thead>
            <tbody>
              {(compiled.layers ?? []).map((layer, i) => (
                <tr key={i} className={i === order ? 'row-highlight' : ''}>
                  <td><i className="swatch" style={{ background: COLORS[i % COLORS.length] }} /> {ORDINALS[i] ?? `f⁽${i}⁾`}</td>
                  <td className="mono">{formatNumber(values[i], 8)}</td>
                  <td className="mono expr-cell">{layer.expr}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="fine-print">三阶及以上导数已解锁边栏档案《三阶导数的空白》。有限阶符号求导会进行常数折叠与恒等化简，显示形式可能比手写结果更长，但数值一致。</p>
      </section>
    </div>
  );
}
