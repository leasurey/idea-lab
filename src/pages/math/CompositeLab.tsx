import { useMemo, useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { LineChart, type ChartSeries } from '../../components/LineChart';
import { SliderRow } from '../../components/ui';
import { useGame } from '../../core/store';
import { AstNode, evaluateAst, parseExpression } from '../../core/math/expression';
import { astToString, differentiate, simplify, substitute } from '../../core/math/calculus';
import { formatNumber } from '../../core/format';

const PRESETS = [
  { label: 'sin(x²)', f: 'sin(x)', g: 'x^2' },
  { label: 'e^(2x+1)', f: 'exp(x)', g: '2*x + 1' },
  { label: '1 / (x²+1)', f: '1 / x', g: 'x^2 + 1' },
  { label: '|sin x|', f: 'abs(x)', g: 'sin(x)' },
  { label: 'cos(ln x)', f: 'cos(x)', g: 'ln(x)' },
];

function parseOrError(expr: string, v: string) {
  try {
    const ast = parseExpression(expr);
    return { ast, error: null as string | null, fn: (x: number) => evaluateAst(ast, { [v]: x }) };
  } catch (e) {
    return { ast: null, error: e instanceof Error ? e.message : '表达式错误', fn: null };
  }
}

export default function CompositeLab() {
  const { recordExperiment } = useGame();
  const [fExpr, setFExpr] = useState('sin(x)');
  const [gExpr, setGExpr] = useState('x^2');
  const [mode, setMode] = useState<'fg' | 'gf'>('fg');
  const [x0, setX0] = useState(1.2);
  const [xMin, setXMin] = useState(-4);
  const [xMax, setXMax] = useState(4);
  const [yMin, setYMin] = useState(-2.5);
  const [yMax, setYMax] = useState(2.5);

  const f = useMemo(() => parseOrError(fExpr, 'x'), [fExpr]);
  const g = useMemo(() => parseOrError(gExpr, 'x'), [gExpr]);

  const composed = useMemo(() => {
    if (!f.ast || !g.ast) return null;
    try {
      const inner = mode === 'fg' ? g.ast : f.ast;
      const outer = mode === 'fg' ? f.ast : g.ast;
      const h = simplify(substitute(outer, 'x', inner));
      const innerD = simplify(differentiate(inner, 'x'));
      const outerD = simplify(differentiate(outer, 'x'));
      // h'(x) = outer'(inner(x)) * inner'(x)
      const product: AstNode = { type: 'binary', op: '*', left: substitute(outerD, 'x', inner), right: innerD };
      const dh = simplify(product);
      return {
        h,
        dh,
        hText: astToString(h),
        dhText: astToString(dh),
        innerD,
        outerD,
        fn: (x: number) => evaluateAst(h, { x }),
        dFn: (x: number) => evaluateAst(dh, { x }),
        error: null as string | null,
      };
    } catch (e) {
      // Still allow plotting if symbolic differentiation failed.
      try {
        const outer = mode === 'fg' ? f.ast : g.ast;
        const inner = mode === 'fg' ? g.ast : f.ast;
        const h = simplify(substitute(outer, 'x', inner));
        return {
          h,
          dh: null,
          hText: astToString(h),
          dhText: '该组合包含暂不支持符号求导的函数',
          innerD: null,
          outerD: null,
          fn: (x: number) => evaluateAst(h, { x }),
          dFn: null,
          error: e instanceof Error ? e.message : '无法求导',
        };
      } catch (e2) {
        return {
          h: null,
          dh: null,
          hText: '',
          dhText: '',
          innerD: null,
          outerD: null,
          fn: null,
          dFn: null,
          error: e2 instanceof Error ? e2.message : '无法复合',
        };
      }
    }
  }, [f.ast, g.ast, mode]);

  const series: ChartSeries[] = useMemo(() => {
    const out: ChartSeries[] = [];
    const sample = (fn: ((x: number) => number) | null) => {
      if (!fn) return [];
      const pts: { x: number; y: number }[] = [];
      for (let i = 0; i <= 480; i++) {
        const x = xMin + ((xMax - xMin) * i) / 480;
        try {
          const y = fn(x);
          pts.push({ x, y: Number.isFinite(y) ? y : NaN });
        } catch {
          pts.push({ x, y: NaN });
        }
      }
      return pts;
    };
    out.push({ label: 'f(x)', color: '#8fa8d8', points: sample(f.fn), dashed: true, width: 1.8 });
    out.push({ label: 'g(x)', color: '#f5a524', points: sample(g.fn), dashed: true, width: 1.8 });
    if (composed?.fn) out.push({ label: mode === 'fg' ? 'h = f(g(x))' : 'h = g(f(x))', color: '#5b8def', points: sample(composed.fn), width: 2.7 });
    if (composed?.dFn) out.push({ label: "h'(x)", color: '#f472b6', points: sample(composed.dFn), dashed: true, width: 2.1 });
    return out;
  }, [f.fn, g.fn, composed, mode, xMin, xMax]);

  const values = useMemo(() => {
    if (!composed?.fn) return null;
    try {
      const innerFn = mode === 'fg' ? g.fn! : f.fn!;
      const outerFn = mode === 'fg' ? f.fn! : g.fn!;
      const inner = innerFn(x0);
      const outerAtInner = outerFn(inner);
      const outerD = composed.outerD ? evaluateAst(composed.outerD, { x: inner }) : NaN;
      const innerD = composed.innerD ? evaluateAst(composed.innerD, { x: x0 }) : NaN;
      return {
        inner,
        h: composed.fn(x0),
        dh: composed.dFn ? composed.dFn(x0) : NaN,
        outerAtInner,
        outerD,
        innerD,
        chainProduct: outerD * innerD,
      };
    } catch {
      return null;
    }
  }, [composed, mode, x0, f.fn, g.fn]);

  const presetActive = (p: (typeof PRESETS)[number]) => p.f === fExpr && p.g === gExpr;

  const reset = () => {
    setFExpr('sin(x)');
    setGExpr('x^2');
    setMode('fg');
    setX0(1.2);
    setXMin(-4);
    setXMax(4);
    setYMin(-2.5);
    setYMax(2.5);
  };

  const record = () => {
    if (!composed?.fn) return;
    recordExperiment({
      lab: 'math',
      title: `复合函数 · ${mode === 'fg' ? 'f(g(x))' : 'g(f(x))'}`,
      summary: `f(x) = ${fExpr}，g(x) = ${gExpr}，按 ${mode === 'fg' ? 'f(g(x))' : 'g(f(x))'} 复合得到 h(x) = ${composed.hText}。${values ? `在 x = ${x0} 处，h(x) ≈ ${formatNumber(values.h, 7)}${Number.isFinite(values.dh) ? `，h'(x) ≈ ${formatNumber(values.dh, 7)}` : ''}。` : ''}`,
      params: { f: fExpr, g: gExpr, 复合顺序: mode === 'fg' ? 'f∘g' : 'g∘f', x0 },
      result: composed.error ?? '复合公式与导数已按链式法则计算。',
      xpKey: 'math:composite',
      xp: 10,
    });
  };

  return (
    <div className="lab-grid lab-grid-side">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>复合函数与链式法则</h2>
            <p>先算内层，再把结果交给外层。系统会按同一套表达式规则算出 h(x) 及其导数，并核对链式法则。</p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>
            <RotateCcw size={14} /> 重置
          </button>
        </div>
        <div className="two-col">
          <label className="field">
            <span>外层 / 内层 f(x)</span>
            <input className={`input input-mono ${f.error ? 'input-error' : ''}`} value={fExpr} onChange={(e) => setFExpr(e.target.value)} spellCheck={false} data-testid="compose-f" />
          </label>
          <label className="field">
            <span>内层 / 外层 g(x)</span>
            <input className={`input input-mono ${g.error ? 'input-error' : ''}`} value={gExpr} onChange={(e) => setGExpr(e.target.value)} spellCheck={false} data-testid="compose-g" />
          </label>
        </div>
        {(f.error || g.error) && <div className="inline-error">表达式错误：{f.error ?? g.error}</div>}
        <div className="field">
          <span>复合顺序</span>
          <div className="segmented" role="radiogroup" aria-label="复合顺序">
            <button type="button" role="radio" aria-checked={mode === 'fg'} className={mode === 'fg' ? 'active' : ''} onClick={() => setMode('fg')}>
              f(g(x)) · f ∘ g
            </button>
            <button type="button" role="radio" aria-checked={mode === 'gf'} className={mode === 'gf' ? 'active' : ''} onClick={() => setMode('gf')}>
              g(f(x)) · g ∘ f
            </button>
          </div>
        </div>
        <div className="preset-row">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              className={`chip-btn ${presetActive(p) ? 'active' : ''}`}
              onClick={() => {
                setFExpr(p.f);
                setGExpr(p.g);
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="formula-box">
          <div>
            <span>h(x)</span>
            <code data-testid="compose-result">{composed ? composed.hText : '—'}</code>
          </div>
          <div>
            <span>h'(x) · 链式法则</span>
            <code>{composed ? composed.dhText : '—'}</code>
          </div>
        </div>
        {composed?.error && <div className="callout callout-warn"><b>导数提示</b><span>{composed.error}</span></div>}
        <div className="control-grid">
          <SliderRow label="求值点 x₀" value={x0} min={xMin} max={xMax} step={0.05} onChange={setX0} />
          <SliderRow label="x 下限" value={xMin} min={-10} max={xMax - 0.5} step={0.5} onChange={(v) => { setXMin(v); if (x0 < v) setX0(v); }} />
          <SliderRow label="x 上限" value={xMax} min={xMin + 0.5} max={10} step={0.5} onChange={(v) => { setXMax(v); if (x0 > v) setX0(v); }} />
          <SliderRow label="y 下限" value={yMin} min={-10} max={yMax - 0.5} step={0.5} onChange={setYMin} />
          <SliderRow label="y 上限" value={yMax} min={yMin + 0.5} max={10} step={0.5} onChange={setYMax} />
        </div>
      </section>
      <section className="panel panel-chart">
        <div className="chart-panel-head">
          <div>
            <h2>三层对照</h2>
            <p>虚线为 f、g 与 h'；实线为复合后的 h。</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={record} disabled={!composed?.fn} data-testid="compose-record">
            <Save size={15} /> 记录本次观察
          </button>
        </div>
        <LineChart series={series} xDomain={[xMin, xMax]} yDomain={[yMin, yMax]} xLabel="x" yLabel="函数值" testId="compose-chart" />
        <div className="chain-check">
          <div className="chain-title">在 x₀ = {formatNumber(x0, 4)} 处核对链式法则</div>
          {values ? (
            <div className="chain-grid">
              <div><span>内层值 · 外层输入</span><b>{formatNumber(values.inner, 6)}</b></div>
              <div><span>外层导数 f'(g(x₀)) 或 g'(f(x₀))</span><b>{formatNumber(values.outerD, 6)}</b></div>
              <div><span>内层导数</span><b>{formatNumber(values.innerD, 6)}</b></div>
              <div><span>两者相乘 = h'(x₀)</span><b>{formatNumber(values.chainProduct, 6)}</b></div>
              <div><span>直接对 h 求导</span><b>{formatNumber(values.dh, 6)}</b></div>
              <div><span>h(x₀)</span><b>{formatNumber(values.h, 6)}</b></div>
            </div>
          ) : (
            <p className="fine-print">当前参数无法求值（可能超出定义域）。</p>
          )}
        </div>
      </section>
    </div>
  );
}
