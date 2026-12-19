/**
 * Safe mathematical expression parser and evaluator.
 * No eval / new Function is ever used. All input is parsed by this module.
 */

export type AstNode =
  | { type: 'number'; value: number }
  | { type: 'variable'; name: string }
  | { type: 'unary'; op: '+' | '-'; arg: AstNode }
  | { type: 'binary'; op: '+' | '-' | '*' | '/' | '^'; left: AstNode; right: AstNode }
  | { type: 'call'; name: string; args: AstNode[] };

export class ExpressionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ExpressionError';
  }
}

type Token =
  | { type: 'number'; value: number; pos: number }
  | { type: 'ident'; value: string; pos: number }
  | { type: 'op'; value: string; pos: number }
  | { type: 'lparen'; pos: number }
  | { type: 'rparen'; pos: number }
  | { type: 'comma'; pos: number }
  | { type: 'eof'; pos: number };

const MAX_EXPRESSION_LENGTH = 240;
const MAX_NODES = 400;

const FUNCTIONS: Record<string, { arity: number | [number, number]; fn: (...args: number[]) => number }> = {
  sin: { arity: 1, fn: Math.sin },
  cos: { arity: 1, fn: Math.cos },
  tan: { arity: 1, fn: Math.tan },
  asin: { arity: 1, fn: Math.asin },
  acos: { arity: 1, fn: Math.acos },
  atan: { arity: 1, fn: Math.atan },
  sinh: { arity: 1, fn: Math.sinh },
  cosh: { arity: 1, fn: Math.cosh },
  tanh: { arity: 1, fn: Math.tanh },
  exp: { arity: 1, fn: Math.exp },
  ln: { arity: 1, fn: Math.log },
  log: { arity: 1, fn: Math.log10 },
  log10: { arity: 1, fn: Math.log10 },
  log2: { arity: 1, fn: Math.log2 },
  sqrt: { arity: 1, fn: Math.sqrt },
  cbrt: { arity: 1, fn: Math.cbrt },
  abs: { arity: 1, fn: Math.abs },
  sign: { arity: 1, fn: Math.sign },
  floor: { arity: 1, fn: Math.floor },
  ceil: { arity: 1, fn: Math.ceil },
  round: { arity: 1, fn: Math.round },
  min: { arity: [1, 8], fn: Math.min },
  max: { arity: [1, 8], fn: Math.max },
  pow: { arity: 2, fn: Math.pow },
  atan2: { arity: 2, fn: Math.atan2 },
  clamp: { arity: 3, fn: (x, a, b) => Math.min(Math.max(x, a), b) },
  mod: { arity: 2, fn: (a, b) => a - b * Math.floor(a / b) },
};

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
};

export function tokenize(input: string): Token[] {
  if (typeof input !== 'string') throw new ExpressionError('表达式必须是文本');
  const src = input.trim();
  if (!src) throw new ExpressionError('表达式不能为空');
  if (src.length > MAX_EXPRESSION_LENGTH) throw new ExpressionError('表达式过长');
  const tokens: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      const start = i;
      let dots = 0;
      while (i < src.length && /[0-9.]/.test(src[i])) {
        if (src[i] === '.') dots++;
        i++;
      }
      if (dots > 1) throw new ExpressionError(`数字格式无效（位置 ${start + 1}）`);
      // scientific notation: 1e-3
      if (i < src.length && (src[i] === 'e' || src[i] === 'E') && /[0-9]/.test(src[i + 1] ?? '')) {
        // Only treat as exponent when not followed by an identifier that is a variable (e.g. 2e)
        const save = i;
        i++;
        if (src[i] === '+' || src[i] === '-') i++;
        if (/[0-9]/.test(src[i] ?? '')) {
          while (i < src.length && /[0-9]/.test(src[i])) i++;
        } else {
          i = save;
        }
      }
      const raw = src.slice(start, i);
      const value = Number(raw);
      if (!Number.isFinite(value)) throw new ExpressionError(`无法解析数字「${raw}」`);
      tokens.push({ type: 'number', value, pos: start });
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      const start = i;
      while (i < src.length && /[A-Za-z0-9_]/.test(src[i])) i++;
      tokens.push({ type: 'ident', value: src.slice(start, i), pos: start });
      continue;
    }
    if ('+-*/^'.includes(ch)) {
      tokens.push({ type: 'op', value: ch, pos: i });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen', pos: i });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', pos: i });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma', pos: i });
      i++;
      continue;
    }
    if (ch === '×') {
      tokens.push({ type: 'op', value: '*', pos: i });
      i++;
      continue;
    }
    if (ch === '÷') {
      tokens.push({ type: 'op', value: '/', pos: i });
      i++;
      continue;
    }
    if (ch === '−') {
      tokens.push({ type: 'op', value: '-', pos: i });
      i++;
      continue;
    }
    throw new ExpressionError(`无法识别的字符「${ch}」（位置 ${i + 1}）`);
  }
  tokens.push({ type: 'eof', pos: src.length });
  return tokens;
}

class Parser {
  private index = 0;
  private nodes = 0;
  constructor(private tokens: Token[]) {}

  private peek(): Token {
    return this.tokens[this.index];
  }

  private next(): Token {
    return this.tokens[this.index++];
  }

  private node<T extends AstNode>(node: T): T {
    this.nodes++;
    if (this.nodes > MAX_NODES) throw new ExpressionError('表达式过于复杂');
    return node;
  }

  parse(): AstNode {
    const expr = this.parseAdd();
    const tok = this.peek();
    if (tok.type !== 'eof') throw new ExpressionError(`意外的符号（位置 ${tok.pos + 1}）`);
    return expr;
  }

  private parseAdd(): AstNode {
    let left = this.parseMul();
    for (;;) {
      const tok = this.peek();
      if (tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
        this.next();
        const right = this.parseMul();
        left = this.node({ type: 'binary', op: tok.value as '+' | '-', left, right });
      } else break;
    }
    return left;
  }

  private parseMul(): AstNode {
    let left = this.parseUnary();
    for (;;) {
      const tok = this.peek();
      if (tok.type === 'op' && (tok.value === '*' || tok.value === '/')) {
        this.next();
        const right = this.parseUnary();
        left = this.node({ type: 'binary', op: tok.value as '*' | '/', left, right });
      } else if (tok.type === 'lparen' || tok.type === 'ident' || tok.type === 'number') {
        // implicit multiplication: 2x, 3sin(x), (x+1)(x-1)
        const right = this.parseUnary();
        left = this.node({ type: 'binary', op: '*', left, right });
      } else break;
    }
    return left;
  }

  private parseUnary(): AstNode {
    const tok = this.peek();
    if (tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
      this.next();
      const arg = this.parseUnary();
      return this.node({ type: 'unary', op: tok.value as '+' | '-', arg });
    }
    return this.parsePower();
  }

  private parsePower(): AstNode {
    const base = this.parsePrimary();
    const tok = this.peek();
    if (tok.type === 'op' && tok.value === '^') {
      this.next();
      // right-associative and allows unary exponent: 2^-x
      const exponent = this.parseUnary();
      return this.node({ type: 'binary', op: '^', left: base, right: exponent });
    }
    return base;
  }

  private parsePrimary(): AstNode {
    const tok = this.next();
    if (tok.type === 'number') return this.node({ type: 'number', value: tok.value });
    if (tok.type === 'ident') {
      const name = tok.value;
      if (this.peek().type === 'lparen') {
        const fnName = name.toLowerCase();
        const def = FUNCTIONS[fnName];
        if (!def) throw new ExpressionError(`未知函数「${name}」`);
        this.next(); // consume (
        const args: AstNode[] = [];
        if (this.peek().type !== 'rparen') {
          args.push(this.parseAdd());
          while (this.peek().type === 'comma') {
            this.next();
            args.push(this.parseAdd());
          }
        }
        const close = this.next();
        if (close.type !== 'rparen') throw new ExpressionError(`函数 ${name} 缺少右括号`);
        const minArgs = Array.isArray(def.arity) ? def.arity[0] : def.arity;
        const maxArgs = Array.isArray(def.arity) ? def.arity[1] : def.arity;
        if (args.length < minArgs || args.length > maxArgs) {
          throw new ExpressionError(`函数 ${name} 的参数数量不正确`);
        }
        return this.node({ type: 'call', name: fnName, args });
      }
      return this.node({ type: 'variable', name });
    }
    if (tok.type === 'lparen') {
      const expr = this.parseAdd();
      const close = this.next();
      if (close.type !== 'rparen') throw new ExpressionError('缺少右括号');
      return expr;
    }
    throw new ExpressionError(tok.type === 'eof' ? '表达式不完整' : `意外的符号（位置 ${tok.pos + 1}）`);
  }
}

export function parseExpression(input: string): AstNode {
  return new Parser(tokenize(input)).parse();
}

export function evaluateAst(node: AstNode, env: Record<string, number> = {}): number {
  switch (node.type) {
    case 'number':
      return node.value;
    case 'variable': {
      if (Object.prototype.hasOwnProperty.call(env, node.name)) return env[node.name];
      const lower = node.name.toLowerCase();
      if (Object.prototype.hasOwnProperty.call(CONSTANTS, lower)) return CONSTANTS[lower];
      throw new ExpressionError(`未知变量「${node.name}」`);
    }
    case 'unary': {
      const v = evaluateAst(node.arg, env);
      return node.op === '-' ? -v : v;
    }
    case 'binary': {
      const a = evaluateAst(node.left, env);
      const b = evaluateAst(node.right, env);
      switch (node.op) {
        case '+':
          return a + b;
        case '-':
          return a - b;
        case '*':
          return a * b;
        case '/':
          return a / b;
        case '^':
          return Math.pow(a, b);
      }
      break;
    }
    case 'call': {
      const def = FUNCTIONS[node.name];
      if (!def) throw new ExpressionError(`未知函数「${node.name}」`);
      const args = node.args.map((arg) => evaluateAst(arg, env));
      return def.fn(...args);
    }
  }
  return NaN;
}

export function compileExpression(input: string): (env?: Record<string, number>) => number {
  const ast = parseExpression(input);
  return (env = {}) => evaluateAst(ast, env);
}

export function evaluateExpression(input: string, env: Record<string, number> = {}): number {
  return evaluateAst(parseExpression(input), env);
}

export function extractVariables(node: AstNode, out: Set<string> = new Set()): Set<string> {
  switch (node.type) {
    case 'variable': {
      const lower = node.name.toLowerCase();
      if (!(lower in CONSTANTS)) out.add(node.name);
      break;
    }
    case 'unary':
      extractVariables(node.arg, out);
      break;
    case 'binary':
      extractVariables(node.left, out);
      extractVariables(node.right, out);
      break;
    case 'call':
      node.args.forEach((a) => extractVariables(a, out));
      break;
    default:
      break;
  }
  return out;
}

export const expressionFunctions = Object.keys(FUNCTIONS);
export const expressionConstants = Object.keys(CONSTANTS);
