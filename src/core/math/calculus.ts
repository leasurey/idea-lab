import { AstNode, ExpressionError, evaluateAst, extractVariables, parseExpression } from './expression';

export function containsVariable(node: AstNode, name: string): boolean {
  return extractVariables(node).has(name);
}

export function substitute(node: AstNode, name: string, replacement: AstNode): AstNode {
  switch (node.type) {
    case 'number':
      return node;
    case 'variable':
      return node.name === name ? replacement : node;
    case 'unary':
      return { type: 'unary', op: node.op, arg: substitute(node.arg, name, replacement) };
    case 'binary':
      return {
        type: 'binary',
        op: node.op,
        left: substitute(node.left, name, replacement),
        right: substitute(node.right, name, replacement),
      };
    case 'call':
      return { type: 'call', name: node.name, args: node.args.map((a) => substitute(a, name, replacement)) };
  }
}

const num = (value: number): AstNode => ({ type: 'number', value });
const bin = (op: '+' | '-' | '*' | '/' | '^', left: AstNode, right: AstNode): AstNode => ({
  type: 'binary',
  op,
  left,
  right,
});
const un = (op: '+' | '-', arg: AstNode): AstNode => ({ type: 'unary', op, arg });
const call = (name: string, ...args: AstNode[]): AstNode => ({ type: 'call', name, args });

function isNumber(n: AstNode, value?: number): boolean {
  return n.type === 'number' && (value === undefined || Math.abs(n.value - value) < 1e-15);
}

export function simplify(node: AstNode): AstNode {
  switch (node.type) {
    case 'number':
    case 'variable':
      return node;
    case 'unary': {
      const arg = simplify(node.arg);
      if (arg.type === 'number') return num(node.op === '-' ? -arg.value : arg.value);
      if (node.op === '+') return arg;
      if (arg.type === 'unary' && arg.op === '-') return arg.arg;
      return un('-', arg);
    }
    case 'binary': {
      const a = simplify(node.left);
      const b = simplify(node.right);
      if (a.type === 'number' && b.type === 'number') {
        const v = evaluateAst({ type: 'binary', op: node.op, left: a, right: b });
        if (Number.isFinite(v)) return num(v);
      }
      switch (node.op) {
        case '+':
          if (isNumber(a, 0)) return b;
          if (isNumber(b, 0)) return a;
          return bin('+', a, b);
        case '-':
          if (isNumber(b, 0)) return a;
          if (isNumber(a, 0)) return simplify(un('-', b));
          return bin('-', a, b);
        case '*':
          if (isNumber(a, 0) || isNumber(b, 0)) return num(0);
          if (isNumber(a, 1)) return b;
          if (isNumber(b, 1)) return a;
          if (isNumber(a, -1)) return simplify(un('-', b));
          if (isNumber(b, -1)) return simplify(un('-', a));
          // constant folding for numeric sub-expressions such as 2 * 3
          if (a.type === 'number' && b.type === 'number') return num(a.value * b.value);
          return bin('*', a, b);
        case '/':
          if (isNumber(a, 0)) return num(0);
          if (isNumber(b, 1)) return a;
          if (isNumber(b, -1)) return simplify(un('-', a));
          if (a.type === 'number' && b.type === 'number' && b.value !== 0) return num(a.value / b.value);
          return bin('/', a, b);
        case '^':
          if (isNumber(b, 0)) return num(1);
          if (isNumber(b, 1)) return a;
          if (isNumber(a, 1)) return num(1);
          if (isNumber(a, 0)) return num(0);
          return bin('^', a, b);
      }
      return bin((node as { op: '*' }).op, a, b);
    }
    case 'call':
      return call(node.name, ...node.args.map(simplify));
  }
}

/** Symbols used internally to keep printed derivative expressions concise. */
const _sin = (u: AstNode) => call('sin', u);
const _cos = (u: AstNode) => call('cos', u);

export function differentiate(node: AstNode, variable = 'x'): AstNode {
  const d = (n: AstNode): AstNode => {
    switch (n.type) {
      case 'number':
        return num(0);
      case 'variable':
        return num(n.name === variable ? 1 : 0);
      case 'unary':
        return n.op === '-' ? un('-', d(n.arg)) : d(n.arg);
      case 'binary': {
        const { left: u, right: v } = n;
        switch (n.op) {
          case '+':
          case '-':
            return bin(n.op, d(u), d(v));
          case '*':
            return bin('+', bin('*', d(u), v), bin('*', u, d(v)));
          case '/':
            return bin('/', bin('-', bin('*', d(u), v), bin('*', u, d(v))), bin('^', v, num(2)));
          case '^': {
            if (!containsVariable(v, variable)) {
              return bin('*', bin('*', v, bin('^', u, bin('-', v, num(1)))), d(u));
            }
            if (!containsVariable(u, variable)) {
              // a^v -> a^v * ln(a) * v'
              return bin('*', bin('*', n, call('ln', u)), d(v));
            }
            // u^v -> u^v * (v' ln u + v u'/u)
            return bin(
              '*',
              n,
              bin('+', bin('*', d(v), call('ln', u)), bin('/', bin('*', v, d(u)), u)),
            );
          }
        }
        break;
      }
      case 'call': {
        const u = n.args[0];
        const du = u ? d(u) : num(0);
        switch (n.name) {
          case 'sin':
            return bin('*', _cos(u), du);
          case 'cos':
            return bin('*', un('-', _sin(u)), du);
          case 'tan':
            return bin('/', du, bin('^', _cos(u), num(2)));
          case 'asin':
            return bin('/', du, call('sqrt', bin('-', num(1), bin('^', u, num(2)))));
          case 'acos':
            return bin('/', un('-', du), call('sqrt', bin('-', num(1), bin('^', u, num(2)))));
          case 'atan':
            return bin('/', du, bin('+', num(1), bin('^', u, num(2))));
          case 'sinh':
            return bin('*', call('cosh', u), du);
          case 'cosh':
            return bin('*', call('sinh', u), du);
          case 'tanh':
            return bin('/', du, bin('^', call('cosh', u), num(2)));
          case 'exp':
            return bin('*', call('exp', u), du);
          case 'ln':
            return bin('/', du, u);
          case 'log':
          case 'log10':
            return bin('/', du, bin('*', u, call('ln', num(10))));
          case 'log2':
            return bin('/', du, bin('*', u, call('ln', num(2))));
          case 'sqrt':
            return bin('/', du, bin('*', num(2), call('sqrt', u)));
          case 'cbrt':
            return bin('/', du, bin('*', num(3), bin('^', call('cbrt', u), num(2))));
          case 'abs':
            return bin('*', call('sign', u), du);
          case 'sign':
          case 'floor':
          case 'ceil':
          case 'round':
            return num(0);
          case 'pow':
            return simplify(d(call('^', n.args[0], n.args[1])));
          case 'min':
          case 'max':
          case 'clamp':
          case 'atan2':
          case 'mod':
            throw new ExpressionError(`函数 ${n.name} 暂不支持符号求导；可使用数值观察`);
          default:
            throw new ExpressionError(`未知函数「${n.name}」`);
        }
      }
    }
    throw new ExpressionError('无法对该表达式求导');
  };
  return simplify(d(node));
}

export function nthDerivative(node: AstNode, order: number, variable = 'x'): AstNode {
  if (!Number.isInteger(order) || order < 0 || order > 8) throw new ExpressionError('求导阶数需为 0 到 8 的整数');
  let cur = node;
  for (let i = 0; i < order; i++) cur = simplify(differentiate(cur, variable));
  return cur;
}

const PRECEDENCE: Record<string, number> = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 4 };

export function astToString(node: AstNode, parentPrec = 0, side: 'left' | 'right' | 'none' = 'none'): string {
  switch (node.type) {
    case 'number': {
      const v = Number(node.value.toPrecision(12));
      return String(v);
    }
    case 'variable':
      return node.name;
    case 'unary': {
      const inner = astToString(node.arg, 3, 'none');
      const text = `${node.op}${inner}`;
      return parentPrec > 3 ? `(${text})` : text;
    }
    case 'binary': {
      const prec = PRECEDENCE[node.op];
      const left = astToString(node.left, prec, 'left');
      const right = astToString(node.right, prec, 'right');
      const text = `${left} ${node.op === '*' ? '·' : node.op === '/' ? '/' : node.op} ${right}`;
      let needParens = prec < parentPrec;
      if (prec === parentPrec) {
        if (side === 'right' && (node.op === '-' || node.op === '/' || node.op === '^')) needParens = true;
        if (side === 'left' && node.op === '^') needParens = true;
      }
      return needParens ? `(${text})` : text;
    }
    case 'call':
      return `${node.name}(${node.args.map((a) => astToString(a, 0)).join(', ')})`;
  }
}

export function compileDerivatives(expression: string, order: number, variable = 'x') {
  const base = parseExpression(expression);
  let cur = base;
  const layers: { expr: string; ast: AstNode; fn: (env?: Record<string, number>) => number }[] = [];
  for (let i = 0; i <= order; i++) {
    const ast = simplify(cur);
    layers.push({ expr: astToString(ast), ast, fn: (env = {}) => evaluateAst(ast, env) });
    if (i < order) cur = differentiate(cur, variable);
  }
  return layers;
}

/** Central finite difference with 2/4 point stencils — used for verification and fallback. */
export function numericDerivative(fn: (x: number) => number, x: number, order = 1, h = 1e-3): number {
  const f = (t: number) => fn(t);
  switch (order) {
    case 0:
      return f(x);
    case 1:
      return (f(x + h) - f(x - h)) / (2 * h);
    case 2:
      return (f(x + h) - 2 * f(x) + f(x - h)) / (h * h);
    case 3:
      return (f(x + 2 * h) - 2 * f(x + h) + 2 * f(x - h) - f(x - 2 * h)) / (2 * h ** 3);
    case 4:
      return (f(x + 2 * h) - 4 * f(x + h) + 6 * f(x) - 4 * f(x - h) + f(x - 2 * h)) / h ** 4;
    default:
      throw new ExpressionError('数值求导最多支持 4 阶');
  }
}

export function sampleFunction(
  fn: (x: number) => number,
  xMin: number,
  xMax: number,
  samples = 420,
): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= samples; i++) {
    const x = xMin + ((xMax - xMin) * i) / samples;
    let y: number;
    try {
      y = fn(x);
    } catch {
      y = NaN;
    }
    pts.push({ x, y });
  }
  return pts;
}

/** Numerical limit probe from left or right; returns table and classification. */
export function probeLimit(
  expression: string,
  a: number,
  side: 'left' | 'right' | 'both',
): {
  rows: { h: number; x: number; value: number | null }[];
  estimate: number | null;
  behavior: 'finite' | 'infinity' | 'negative-infinity' | 'oscillating' | 'undefined';
  label: string;
} {
  const fn = (x: number): number => evaluateAst(parseExpression(expression), { x });
  const sides: ('left' | 'right')[] = side === 'both' ? ['left', 'right'] : [side];
  const rows: { h: number; x: number; value: number | null }[] = [];
  let lastValues: number[] = [];
  let lastSideValues: number[][] = [];
  for (const s of sides) {
    const dir = s === 'left' ? -1 : 1;
    const vals: number[] = [];
    for (let k = 1; k <= 8; k++) {
      const h = Math.pow(10, -k);
      const x = a + dir * h;
      let value: number;
      try {
        value = fn(x);
      } catch {
        value = NaN;
      }
      const finite = Number.isFinite(value);
      if (s === (side === 'both' ? 'right' : side) || side === 'both') {
        // For 'both', rows are listed with signed h so both sides are visible.
        rows.push({ h: side === 'both' ? dir * h : h, x, value: finite ? value : null });
      }
      vals.push(finite ? value : NaN);
    }
    const finiteVals = vals.filter((v) => Number.isFinite(v));
    lastSideValues.push(finiteVals.slice(-3));
    lastValues = lastSideValues[lastSideValues.length - 1] ?? [];
  }

  type LimitBehavior = 'finite' | 'infinity' | 'negative-infinity' | 'oscillating' | 'undefined';
  const classify = (vals: number[]): { behavior: LimitBehavior; estimate: number | null; label: string } => {
    if (vals.length === 0) return { behavior: 'undefined', estimate: null, label: '未定义 / 无实数取值' };
    const last = vals[vals.length - 1];
    if (Math.abs(last) > 1e7) {
      return last > 0
        ? { behavior: 'infinity', estimate: null, label: '→ +∞' }
        : { behavior: 'negative-infinity', estimate: null, label: '→ −∞' };
    }
    // oscillation: successive values don't settle
    if (vals.length >= 3) {
      const d1 = Math.abs(vals[1] - vals[0]);
      const d2 = Math.abs(vals[2] - vals[1]);
      if (d1 > 1e-3 && d2 > 1e-3 && Math.abs(vals[2] - vals[0]) > 1e-2) {
        return { behavior: 'oscillating', estimate: null, label: '持续振荡，未趋于定值' };
      }
    }
    return { behavior: 'finite', estimate: last, label: `≈ ${Number(last.toPrecision(8))}` };
  };

  if (side === 'both') {
    const left = classify(lastSideValues[0] ?? []);
    const right = classify(lastSideValues[1] ?? []);
    const sameFinite =
      left.behavior === 'finite' &&
      right.behavior === 'finite' &&
      left.estimate !== null &&
      right.estimate !== null &&
      Math.abs(left.estimate - right.estimate) <= 1e-4 * Math.max(1, Math.abs(left.estimate));
    const sameInf = left.behavior === right.behavior && left.behavior !== 'finite';
    if (sameFinite) {
      return { rows, estimate: right.estimate, behavior: 'finite', label: `双侧极限存在 ≈ ${Number((right.estimate as number).toPrecision(8))}` };
    }
    if (sameInf) return { rows, estimate: null, behavior: left.behavior, label: `双侧均 ${left.label}` };
    return {
      rows,
      estimate: null,
      behavior: 'undefined',
      label: `左右极限不一致（左 ${left.label}，右 ${right.label}）`,
    };
  }
  const result = classify(lastValues);
  const sideName = side === 'left' ? '左极限' : '右极限';
  return { rows, ...result, label: `${sideName}${result.behavior === 'finite' ? '存在 ' : ' '}${result.label}` };
}
