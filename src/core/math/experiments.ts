import { evaluateAst, parseExpression } from './expression';

export interface LogisticParams {
  r: number;
  x0: number;
  steps: number;
}

export interface LogisticResult {
  trajectory: { n: number; x: number }[];
  twin: { n: number; x: number }[];
  finalValues: number[];
  lyapunov: number;
  period: number | null;
  periodLabel: string;
  divergenceAt: number | null;
  bounded: boolean;
  regime: string;
}

export function logisticStep(r: number, x: number): number {
  return r * x * (1 - x);
}

/** Cluster the tail of an orbit to identify attractive periodic cycles. */
export function detectPeriod(values: number[], tolerance = 0.008): number | null {
  if (values.length < 8) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const clusters: { sum: number; count: number }[] = [];
  for (const v of sorted) {
    const last = clusters[clusters.length - 1];
    if (last && Math.abs(v - last.sum / last.count) < tolerance) {
      last.sum += v;
      last.count++;
    } else {
      clusters.push({ sum: v, count: 1 });
    }
  }
  // single-valued clusters should dominate the orbit tail
  const significant = clusters.filter((c) => c.count >= Math.max(2, Math.floor(values.length / (clusters.length * 3 + 2))));
  const covered = significant.reduce((s, c) => s + c.count, 0);
  if (significant.length > 0 && significant.length <= 16 && covered / values.length >= 0.75) {
    return significant.length;
  }
  return null;
}

export function runLogistic({ r, x0, steps }: LogisticParams): LogisticResult {
  const trajectory: { n: number; x: number }[] = [];
  const twin: { n: number; x: number }[] = [];
  const epsilon = 1e-9;
  const x0b = Math.min(0.999999, x0 + epsilon);
  let x = x0;
  let y = x0b;
  let xPrev = x;
  let lyapSum = 0;
  let lyapCount = 0;
  let divergenceAt: number | null = null;
  let bounded = true;
  for (let n = 0; n <= steps; n++) {
    trajectory.push({ n, x });
    twin.push({ n, x: y });
    if (divergenceAt === null && Math.abs(x - y) > 0.05) divergenceAt = n;
    if (n === steps) break;
    // Lyapunov exponent along the actual orbit
    const deriv = Math.abs(r * (1 - 2 * x));
    if (deriv > 1e-12) {
      lyapSum += Math.log(deriv);
      lyapCount++;
    }
    xPrev = x;
    x = logisticStep(r, x);
    y = logisticStep(r, y);
    if (!Number.isFinite(x) || Math.abs(x) > 1e6) {
      bounded = false;
      break;
    }
    if (x < 0 || x > 1) bounded = false;
    void xPrev;
  }
  const finalWindow = trajectory.slice(-Math.min(48, Math.max(8, Math.floor(trajectory.length / 2)))).map((p) => p.x);
  const period = bounded ? detectPeriod(finalWindow) : null;
  const lyapunov = lyapCount > 0 && bounded ? lyapSum / lyapCount : NaN;

  let regime: string;
  if (!bounded) regime = '发散（超出 [0, 1]）';
  else if (r <= 1) regime = '衰减至 0';
  else if (r < 3) regime = '收敛到非零不动点';
  else if (Math.abs(r - 3) < 0.02) regime = '倍周期分岔临界';
  else if (r < 3.4495) regime = '周期 2';
  else if (r < 3.5441) regime = '周期 4';
  else if (r < 3.56995) regime = '倍周期级联';
  else if (period !== null) regime = `混沌区中的周期 ${period} 窗口`;
  else regime = '混沌（对初值敏感）';

  return {
    trajectory,
    twin,
    finalValues: finalWindow,
    lyapunov,
    period,
    periodLabel: period === null ? '未检测到短周期' : `周期 ${period}`,
    divergenceAt,
    bounded,
    regime,
  };
}

/** Lyapunov exponent via Benettin's tangent-space iteration. */
export function lyapunovExponent(r: number, x0: number, warmup = 500, iterations = 4000): number {
  let x = x0;
  for (let i = 0; i < warmup; i++) x = logisticStep(r, x);
  let sum = 0;
  let count = 0;
  for (let i = 0; i < iterations; i++) {
    const d = Math.abs(r * (1 - 2 * x));
    if (d > 1e-14) {
      sum += Math.log(d);
      count++;
    }
    x = logisticStep(r, x);
  }
  return count ? sum / count : NaN;
}

export interface BifurcationPoint {
  r: number;
  x: number;
}

export function bifurcationPoints(rMin: number, rMax: number, columns: number, warmup = 180, keep = 90): BifurcationPoint[] {
  const pts: BifurcationPoint[] = [];
  const step = (rMax - rMin) / Math.max(1, columns - 1);
  for (let i = 0; i < columns; i++) {
    const r = rMin + i * step;
    let x = 0.37;
    for (let k = 0; k < warmup; k++) x = logisticStep(r, x);
    for (let k = 0; k < keep; k++) {
      x = logisticStep(r, x);
      if (Number.isFinite(x)) pts.push({ r, x });
    }
  }
  return pts;
}

export interface SequenceResult {
  terms: number[];
  classification: 'convergent' | 'divergent' | 'periodic' | 'unsettled' | 'invalid';
  label: string;
  estimate: number | null;
  period: number | null;
  differences: number[];
  error?: string;
}

export function analyzeSequence(expression: string, initial: number, count: number): SequenceResult {
  const empty: SequenceResult = {
    terms: [],
    classification: 'invalid',
    label: '表达式无效',
    estimate: null,
    period: null,
    differences: [],
  };
  let ast;
  try {
    ast = parseExpression(expression);
  } catch (e) {
    return { ...empty, error: e instanceof Error ? e.message : '解析失败' };
  }
  const n = Math.max(2, Math.min(200, Math.floor(count)));
  const terms: number[] = [initial];
  let a = initial;
  for (let k = 0; k < n; k++) {
    let next: number;
    try {
      next = evaluateAst(ast, { a, n: k });
    } catch (e) {
      return {
        ...empty,
        terms,
        error: e instanceof Error ? e.message : '计算失败',
      };
    }
    terms.push(next);
    if (!Number.isFinite(next) || Math.abs(next) > 1e12) {
      return {
        terms: Number.isFinite(next) ? terms : terms.slice(0, -1),
        classification: 'divergent',
        label: '发散（数值超出可表示范围）',
        estimate: null,
        period: null,
        differences: [],
      };
    }
    a = next;
  }
  const differences = terms.slice(1).map((v, i) => v - terms[i]);
  const tail = terms.slice(-Math.min(12, terms.length));
  const lastDiff = Math.abs(differences[differences.length - 1] ?? Infinity);
  const prevDiff = Math.abs(differences[differences.length - 2] ?? Infinity);
  if (tail.some((v) => Math.abs(v) > 1e7) || (lastDiff > prevDiff * 1.05 && lastDiff > 1)) {
    return {
      terms,
      classification: 'divergent',
      label: '发散',
      estimate: null,
      period: null,
      differences,
    };
  }
  if (lastDiff < 1e-7 && Math.abs(prevDiff) < 1e-6) {
    return {
      terms,
      classification: 'convergent',
      label: '收敛',
      estimate: terms[terms.length - 1],
      period: null,
      differences,
    };
  }
  const period = detectPeriod(tail, 0.006);
  if (period !== null && period > 1) {
    return {
      terms,
      classification: 'periodic',
      label: `振荡于周期 ${period}`,
      estimate: null,
      period,
      differences,
    };
  }
  return {
    terms,
    classification: 'unsettled',
    label: '尚在变化（可增加项数再观察）',
    estimate: null,
    period: null,
    differences,
  };
}

/* ----------------------------- Recursion & iteration ---------------------------- */

export function factorialTrace(n: number): { depth: number; frame: string; result?: number }[] {
  const nn = Math.max(0, Math.min(12, Math.floor(n)));
  const frames: { depth: number; frame: string; result?: number }[] = [];
  for (let k = nn; k >= 1; k--) frames.push({ depth: nn - k, frame: `fact(${k}) → ${k} × fact(${k - 1})` });
  frames.push({ depth: nn, frame: 'fact(0) = 1（基准情形）', result: 1 });
  let acc = 1;
  for (let k = 1; k <= nn; k++) {
    acc *= k;
    frames.push({ depth: nn - k, frame: `返回 fact(${k}) = ${acc}`, result: acc });
  }
  return frames;
}

export function factorial(n: number): number {
  let acc = 1;
  for (let i = 2; i <= n; i++) acc *= i;
  return acc;
}

export interface FibComparison {
  n: number;
  value: number;
  recursiveCalls: number;
  iterativeSteps: number;
}

export function fibonacciValue(n: number): number {
  let a = 0;
  let b = 1;
  for (let i = 0; i < n; i++) [a, b] = [b, a + b];
  return a;
}

export function fibonacciComparison(n: number): FibComparison {
  const nn = Math.max(1, Math.min(20, Math.floor(n)));
  // Exact recursive call count for F(n): C(0)=1, C(1)=1, C(n)=1+C(n-1)+C(n-2)
  const calls = [1, 1];
  for (let i = 2; i <= nn; i++) calls[i] = 1 + calls[i - 1] + calls[i - 2];
  return {
    n: nn,
    value: fibonacciValue(nn),
    recursiveCalls: calls[nn],
    iterativeSteps: nn,
  };
}

export interface CallTreeNode {
  label: string;
  depth: number;
  value: number;
  children: CallTreeNode[];
}

export function fibonacciTree(n: number): CallTreeNode {
  const build = (k: number, depth: number): CallTreeNode => {
    if (k <= 1) return { label: `F(${k})`, depth, value: k, children: [] };
    return {
      label: `F(${k})`,
      depth,
      value: fibonacciValue(k),
      children: [build(k - 1, depth + 1), build(k - 2, depth + 1)],
    };
  };
  return build(Math.max(0, Math.min(6, Math.floor(n))), 0);
}

export function hanoiMoves(n: number): { from: string; to: string; disk: number; step: number }[] {
  const nn = Math.max(1, Math.min(8, Math.floor(n)));
  const moves: { from: string; to: string; disk: number; step: number }[] = [];
  const solve = (k: number, from: string, to: string, via: string) => {
    if (k === 0) return;
    solve(k - 1, from, via, to);
    moves.push({ from, to, disk: k, step: moves.length + 1 });
    solve(k - 1, via, to, from);
  };
  solve(nn, 'A', 'C', 'B');
  return moves;
}
