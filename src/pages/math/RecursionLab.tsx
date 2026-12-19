import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw, Save, SkipBack, SkipForward } from 'lucide-react';
import { SliderRow, Tabs } from '../../components/ui';
import { useGame } from '../../core/store';
import {
  CallTreeNode,
  factorial,
  factorialTrace,
  fibonacciComparison,
  fibonacciTree,
  fibonacciValue,
  hanoiMoves,
} from '../../core/math/experiments';
import { formatNumber } from '../../core/format';

type Mode = 'factorial' | 'fibonacci' | 'hanoi';

const MODE_KEY: Record<Mode, string> = { factorial: '阶乘', fibonacci: '斐波那契', hanoi: '汉诺塔' };

function FactorialView({ n, setN }: { n: number; setN: (n: number) => void }) {
  const frames = useMemo(() => factorialTrace(n), [n]);
  const [step, setStep] = useState(frames.length - 1);
  useEffect(() => {
    setStep(factorialTrace(n).length - 1);
  }, [n]);
  return (
    <div className="recursion-view">
      <SliderRow label="输入 n" value={n} min={0} max={12} step={1} onChange={(v) => setN(Math.round(v))} hint="栈深度 = n + 1" testId="factorial-n" />
      <div className="stack-visual" data-testid="factorial-stack">
        {frames.slice(0, step + 1).map((f, i) => (
          <div key={i} className={`stack-frame ${i === step ? 'current' : ''}`} style={{ marginLeft: `${Math.min(8, f.depth) * 14}px` }}>
            <span className="frame-depth">{String(f.depth).padStart(2, '0')}</span>
            <code>{f.frame}</code>
          </div>
        ))}
      </div>
      <div className="btn-row">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStep(0)}>
          <SkipBack size={14} /> 回到调用
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
          <ChevronLeft size={14} /> 上一步
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStep((s) => Math.min(frames.length - 1, s + 1))} disabled={step >= frames.length - 1}>
          下一步 <ChevronRight size={14} />
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStep(frames.length - 1)}>
          <SkipForward size={14} /> 完成返回
        </button>
      </div>
      <div className="rec-result">
        <div><span>递归结果</span><b data-testid="factorial-result">{n}! = {factorial(n).toLocaleString('en-US')}</b></div>
        <div><span>调用帧数（含基准）</span><b>{n + 1}</b></div>
        <div><span>迭代乘法次数</span><b>{Math.max(0, n - 1)}</b></div>
      </div>
      <p className="fine-print">阶乘的递归写法与迭代写法代价接近：递归多占用调用栈。把 n 调大，观察栈帧如何先一路压入、再逐层弹出。</p>
    </div>
  );
}

function FibTreeSvg({ tree }: { tree: CallTreeNode }) {
  let leaf = 0;
  let maxDepth = 0;
  const layout = (node: CallTreeNode): CallTreeNode & { x: number; px: number } => {
    const any = node as CallTreeNode & { x?: number; px?: number };
    maxDepth = Math.max(maxDepth, node.depth);
    if (node.children.length === 0) {
      any.px = leaf * 46 + 24;
      any.x = any.px;
      leaf++;
    } else {
      const kids = node.children.map(layout);
      any.x = (kids[0].x + kids[kids.length - 1].x) / 2;
      any.px = any.x;
    }
    return any as CallTreeNode & { x: number; px: number };
  };
  layout(tree);
  const width = Math.max(420, leaf * 46);
  const height = (maxDepth + 1) * 48 + 16;
  const lines: { x1: number; y1: number; x2: number; y2: number }[] = [];
  const nodes: (CallTreeNode & { x: number })[] = [];
  const walk = (node: CallTreeNode & { x: number }) => {
    nodes.push(node);
    for (const c of node.children) {
      lines.push({ x1: node.x, y1: node.depth * 48 + 30, x2: (c as CallTreeNode & { x: number }).x, y2: c.depth * 48 + 44 });
      walk(c as CallTreeNode & { x: number });
    }
  };
  walk(tree as CallTreeNode & { x: number });
  return (
    <div className="tree-scroll">
      <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label="斐波那契递归调用树">
        {lines.map((l, i) => (
          <line key={i} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke="var(--line-strong)" strokeWidth="1.4" />
        ))}
        {nodes.map((nd, i) => (
          <g key={i}>
            <circle cx={nd.x} cy={nd.depth * 48 + 16} r="15" fill={nd.children.length ? '#5b8def' : '#30c27a'} opacity="0.92" />
            <text x={nd.x} y={nd.depth * 48 + 20} textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">
              {nd.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

function FibonacciView({ n, setN }: { n: number; setN: (n: number) => void }) {
  const rows = useMemo(() => Array.from({ length: n }, (_, i) => fibonacciComparison(i + 1)), [n]);
  const current = fibonacciComparison(n);
  const tree = useMemo(() => fibonacciTree(Math.min(n, 6)), [n]);
  const maxCalls = rows[rows.length - 1].recursiveCalls;
  return (
    <div className="recursion-view">
      <SliderRow label="输入 n" value={n} min={1} max={20} step={1} onChange={(v) => setN(Math.round(v))} hint="F(0)=0，F(1)=1，F(n)=F(n−1)+F(n−2)" testId="fibonacci-n" />
      <div className="rec-result">
        <div><span>迭代结果 F({n})</span><b data-testid="fibonacci-result">{fibonacciValue(n).toLocaleString('en-US')}</b></div>
        <div><span>朴素递归调用次数</span><b>{current.recursiveCalls.toLocaleString('en-US')}</b></div>
        <div><span>迭代步数</span><b>{current.iterativeSteps}</b></div>
        <div><span>调用 / 迭代 倍率</span><b>{formatNumber(current.recursiveCalls / current.iterativeSteps, 5)}×</b></div>
      </div>
      <div className="fib-columns">
        <div className="fib-bars">
          <h3 className="minor-title">递归调用次数增长（对数刻度）</h3>
          <div className="bar-list">
            {rows.map((r) => (
              <div key={r.n} className="bar-row">
                <span>n = {r.n}</span>
                <div className="bar-track">
                  <i style={{ width: `${Math.max(3, (Math.log2(r.recursiveCalls) / Math.log2(maxCalls)) * 100)}%` }} />
                </div>
                <b>{r.recursiveCalls.toLocaleString('en-US')}</b>
              </div>
            ))}
          </div>
        </div>
        <div className="fib-tree">
          <h3 className="minor-title">调用树（最多展开到 n = 6）</h3>
          <FibTreeSvg tree={tree} />
          <p className="fine-print">同一个子树会被反复计算。例如 F(3) 在 F(6) 的展开中出现多次；迭代写法则只需要 n 步。</p>
        </div>
      </div>
    </div>
  );
}

function HanoiView({ n, setN }: { n: number; setN: (n: number) => void }) {
  const moves = useMemo(() => hanoiMoves(n), [n]);
  const [step, setStep] = useState(0);
  useEffect(() => {
    setStep(0);
  }, [n]);
  const pegs = useMemo(() => {
    const state: Record<'A' | 'B' | 'C', number[]> = { A: Array.from({ length: n }, (_, i) => n - i), B: [], C: [] };
    for (let i = 0; i < step; i++) {
      const m = moves[i];
      const disk = state[m.from as 'A' | 'B' | 'C'].pop();
      if (disk !== undefined) state[m.to as 'A' | 'B' | 'C'].push(disk);
    }
    return state;
  }, [n, moves, step]);
  const active = step > 0 ? moves[step - 1] : null;
  return (
    <div className="recursion-view">
      <SliderRow label="圆盘数量 n" value={n} min={1} max={8} step={1} onChange={(v) => setN(Math.round(v))} hint={`最少需要 2^${n} − 1 = ${Math.pow(2, n) - 1} 步`} testId="hanoi-n" />
      <div className="hanoi-stage" role="img" aria-label={`汉诺塔当前状态：第 ${step} 步，共 ${moves.length} 步`}>
        {(['A', 'B', 'C'] as const).map((peg) => (
          <div key={peg} className="hanoi-peg">
            <div className="hanoi-stack">
              <div className="hanoi-rod" />
              {pegs[peg].map((disk) => (
                <div
                  key={disk}
                  className={`hanoi-disk ${active && active.to === peg && active.disk === disk ? 'active' : ''}`}
                  style={{ width: `${28 + disk * 9}%`, background: `hsl(${205 + disk * 24} 72% ${62 - disk * 3}%)` }}
                >
                  {disk}
                </div>
              ))}
            </div>
            <div className="hanoi-base" />
            <span>{peg}</span>
          </div>
        ))}
      </div>
      <div className="hanoi-controls">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStep(0)} aria-label="回到起点"><SkipBack size={15} /></button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0} aria-label="上一步"><ChevronLeft size={15} /></button>
        <input type="range" className="range" min={0} max={moves.length} step={1} value={step} onChange={(e) => setStep(Number(e.target.value))} aria-label="汉诺塔步骤" />
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStep((s) => Math.min(moves.length, s + 1))} disabled={step === moves.length} aria-label="下一步"><ChevronRight size={15} /></button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStep(moves.length)} aria-label="最后一步"><SkipForward size={15} /></button>
      </div>
      <div className="rec-result">
        <div><span>当前步骤</span><b data-testid="hanoi-step">{step} / {moves.length}</b></div>
        <div><span>当前移动</span><b>{active ? `${active.disk} 号盘：${active.from} → ${active.to}` : '尚未移动'}</b></div>
        <div><span>递归深度</span><b>{n}</b></div>
      </div>
      <div className="table-scroll hanoi-table">
        <table className="data-table mono-table">
          <thead>
            <tr><th>步</th><th>移动</th><th>圆盘</th></tr>
          </thead>
          <tbody>
            {moves.map((m, i) => (
              <tr key={m.step} className={i === step - 1 ? 'row-highlight' : ''}>
                <td>{m.step}</td>
                <td>{m.from} → {m.to}</td>
                <td>#{m.disk}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="fine-print">每一步都来自真实的递归求解过程。圆盘只能移到空杆或更大的圆盘上；移动记录可直接核对。</p>
    </div>
  );
}

export default function RecursionLab() {
  const { recordExperiment, recordFlag } = useGame();
  const [mode, setMode] = useState<Mode>('factorial');
  const [factN, setFactN] = useState(5);
  const [fibN, setFibN] = useState(10);
  const [hanoiN, setHanoiN] = useState(3);

  useEffect(() => {
    if (factN >= 7 || fibN >= 10 || hanoiN >= 4) recordFlag('math.recursion');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [factN, fibN, hanoiN]);

  const reset = () => {
    setFactN(5);
    setFibN(10);
    setHanoiN(3);
  };

  const record = () => {
    if (mode === 'factorial') {
      recordExperiment({
        lab: 'math',
        title: `递归与迭代 · 阶乘 n=${factN}`,
        summary: `按定义递归展开 fact(${factN})：共 ${factN + 1} 个调用帧，先压栈到 fact(0)=1，再逐层返回；结果为 ${factorial(factN)}。`,
        params: { 模型: '阶乘', n: factN, 调用帧: factN + 1 },
        result: `fact(${factN}) = ${factorial(factN)}`,
        xpKey: 'math:recursion',
        xp: 10,
      });
    } else if (mode === 'fibonacci') {
      const c = fibonacciComparison(fibN);
      recordExperiment({
        lab: 'math',
        title: `递归与迭代 · 斐波那契 n=${fibN}`,
        summary: `F(${fibN}) = ${c.value}。朴素递归需要 ${c.recursiveCalls} 次函数调用，迭代只需 ${c.iterativeSteps} 步，相差 ${formatNumber(c.recursiveCalls / c.iterativeSteps, 5)} 倍。`,
        params: { 模型: '斐波那契', n: fibN, 递归调用: c.recursiveCalls, 迭代步数: c.iterativeSteps },
        result: `F(${fibN}) = ${c.value}`,
        xpKey: 'math:recursion',
        xp: 10,
      });
    } else {
      const moves = hanoiMoves(hanoiN);
      recordExperiment({
        lab: 'math',
        title: `递归与迭代 · 汉诺塔 n=${hanoiN}`,
        summary: `递归求解 ${hanoiN} 个圆盘，共生成 ${moves.length} 步合法移动（等于 2^${hanoiN} − 1）。`,
        params: { 模型: '汉诺塔', n: hanoiN, 步数: moves.length },
        result: `最少步数 = ${moves.length}`,
        xpKey: 'math:recursion',
        xp: 10,
      });
    }
  };

  return (
    <div className="panel">
      <div className="panel-head">
        <div>
          <h2>递归与迭代</h2>
          <p>递归把问题交给更小的自己，迭代用循环一步步推进。比较它们的过程、调用次数与代价。</p>
        </div>
        <div className="btn-row">
          <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>
            <RotateCcw size={14} /> 重置
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={record} data-testid="recursion-record">
            <Save size={14} /> 记录本次观察
          </button>
        </div>
      </div>
      <Tabs
        ariaLabel="递归模型"
        active={mode}
        onChange={(id) => setMode(id as Mode)}
        tabs={[
          { id: 'factorial', label: '阶乘 · 调用栈' },
          { id: 'fibonacci', label: '斐波那契 · 重复子问题' },
          { id: 'hanoi', label: '汉诺塔 · 递归移动' },
        ]}
      />
      <div className="recursion-body">
        {mode === 'factorial' && <FactorialView n={factN} setN={setFactN} />}
        {mode === 'fibonacci' && <FibonacciView n={fibN} setN={setFibN} />}
        {mode === 'hanoi' && <HanoiView n={hanoiN} setN={setHanoiN} />}
      </div>
    </div>
  );
}
