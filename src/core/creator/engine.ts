import { Comparator, ExperimentDef, PublicExperimentMeta, ValidationIssue, VariableDef } from './types';
import { evaluateAst, extractVariables, parseExpression, ExpressionError, expressionConstants, expressionFunctions } from '../math/expression';

export const EXPERIMENT_LIMITS = {
  maxTitle: 40,
  maxSummary: 300,
  maxInstructions: 1500,
  maxAuthor: 24,
  maxTags: 6,
  maxTagLength: 16,
  maxVariables: 20,
  maxBlocks: 40,
  maxExprLength: 120,
  maxTicks: 500,
  minTicks: 20,
  minTickMs: 60,
  maxTickMs: 1000,
  maxEvents: 80,
  maxSeriesLength: 501,
} as const;

const COMPARATORS: Comparator[] = ['>', '>=', '<', '<=', '==', '!='];
const RESERVED = new Set([...expressionFunctions, ...expressionConstants]);

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  // remove control chars except newlines and tabs
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').slice(0, maxLength);
}

export function makeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}${rand}`;
}

export function computeComparison(left: number, op: Comparator, right: number): boolean {
  switch (op) {
    case '>':
      return left > right;
    case '>=':
      return left >= right;
    case '<':
      return left < right;
    case '<=':
      return left <= right;
    case '==':
      return Math.abs(left - right) < 1e-9;
    case '!=':
      return Math.abs(left - right) >= 1e-9;
  }
}

function validateExpr(
  expr: unknown,
  path: string,
  numericVars: Set<string>,
  issues: ValidationIssue[],
  allowEmpty = false,
): string {
  const s = cleanText(expr, EXPERIMENT_LIMITS.maxExprLength + 1).trim();
  if (!s) {
    if (!allowEmpty) issues.push({ path, message: '表达式不能为空' });
    return '';
  }
  if (s.length > EXPERIMENT_LIMITS.maxExprLength) {
    issues.push({ path, message: `表达式不能超过 ${EXPERIMENT_LIMITS.maxExprLength} 个字符` });
    return s.slice(0, EXPERIMENT_LIMITS.maxExprLength);
  }
  try {
    const ast = parseExpression(s);
    const vars = extractVariables(ast);
    for (const v of vars) {
      if (!numericVars.has(v)) issues.push({ path, message: `表达式引用了未定义的数值变量「${v}」` });
    }
    evaluateAst(ast, Object.fromEntries([...numericVars].map((v) => [v, 1])));
  } catch (e) {
    issues.push({ path, message: e instanceof ExpressionError ? e.message : '表达式无效' });
  }
  return s;
}

/** Validate and sanitize an untrusted experiment definition. Never executes uploaded code. */
export function validateExperiment(
  input: unknown,
  options: { requireOutput?: boolean } = {},
): { ok: boolean; issues: ValidationIssue[]; value?: ExperimentDef } {
  const issues: ValidationIssue[] = [];
  const requireOutput = options.requireOutput ?? true;
  if (!isRecord(input)) {
    return { ok: false, issues: [{ path: 'root', message: '实验定义必须是一个 JSON 对象' }] };
  }
  if (input.schema !== 'idea-lab-experiment') issues.push({ path: 'schema', message: 'schema 必须为 idea-lab-experiment' });
  if (input.version !== 1) issues.push({ path: 'version', message: '仅支持版本 1 的实验定义' });
  const type = input.type;
  if (type !== 'dynamic' && type !== 'logic' && type !== 'data') {
    issues.push({ path: 'type', message: '实验类型应为 dynamic、logic 或 data' });
  }
  const title = cleanText(input.title, EXPERIMENT_LIMITS.maxTitle + 1).trim();
  if (!title) issues.push({ path: 'title', message: '请填写实验标题' });
  if (title.length > EXPERIMENT_LIMITS.maxTitle) issues.push({ path: 'title', message: `标题不能超过 ${EXPERIMENT_LIMITS.maxTitle} 个字符` });
  const summary = cleanText(input.summary, EXPERIMENT_LIMITS.maxSummary + 1).trim();
  if (!summary) issues.push({ path: 'summary', message: '请填写实验简介' });
  if (summary.length > EXPERIMENT_LIMITS.maxSummary) issues.push({ path: 'summary', message: `简介不能超过 ${EXPERIMENT_LIMITS.maxSummary} 个字符` });
  const instructions = cleanText(input.instructions ?? '', EXPERIMENT_LIMITS.maxInstructions + 1).trim();
  if (instructions.length > EXPERIMENT_LIMITS.maxInstructions) issues.push({ path: 'instructions', message: `操作说明不能超过 ${EXPERIMENT_LIMITS.maxInstructions} 个字符` });
  const author = cleanText(input.author ?? '', EXPERIMENT_LIMITS.maxAuthor + 1).trim() || '匿名研究员';
  if (author.length > EXPERIMENT_LIMITS.maxAuthor) issues.push({ path: 'author', message: `作者名不能超过 ${EXPERIMENT_LIMITS.maxAuthor} 个字符` });

  const rawTags = Array.isArray(input.tags) ? input.tags : [];
  const tags: string[] = [];
  if (rawTags.length > EXPERIMENT_LIMITS.maxTags) issues.push({ path: 'tags', message: `标签最多 ${EXPERIMENT_LIMITS.maxTags} 个` });
  rawTags.slice(0, EXPERIMENT_LIMITS.maxTags).forEach((t, i) => {
    const s = cleanText(t, EXPERIMENT_LIMITS.maxTagLength + 1).trim().replace(/^#/, '');
    if (!s) issues.push({ path: `tags[${i}]`, message: '标签不能为空' });
    else if (s.length > EXPERIMENT_LIMITS.maxTagLength) issues.push({ path: `tags[${i}]`, message: `单个标签不能超过 ${EXPERIMENT_LIMITS.maxTagLength} 个字符` });
    else if (!tags.includes(s)) tags.push(s);
  });

  const rawVars = Array.isArray(input.variables) ? input.variables : [];
  if (rawVars.length === 0) issues.push({ path: 'variables', message: '至少需要 1 个变量' });
  if (rawVars.length > EXPERIMENT_LIMITS.maxVariables) issues.push({ path: 'variables', message: `变量最多 ${EXPERIMENT_LIMITS.maxVariables} 个` });
  const variables: VariableDef[] = [];
  const varById = new Map<string, VariableDef>();
  rawVars.slice(0, EXPERIMENT_LIMITS.maxVariables).forEach((rv, i) => {
    const p = `variables[${i}]`;
    if (!isRecord(rv)) {
      issues.push({ path: p, message: '变量格式无效' });
      return;
    }
    const id = typeof rv.id === 'string' ? rv.id.trim() : '';
    if (!/^[A-Za-z_][A-Za-z0-9_]{0,15}$/.test(id)) {
      issues.push({ path: `${p}.id`, message: '变量标识符须以字母或下划线开头，仅含字母、数字、下划线，最长 16 字符' });
    } else if (RESERVED.has(id.toLowerCase())) {
      issues.push({ path: `${p}.id`, message: `「${id}」是保留名称` });
    } else if (varById.has(id)) {
      issues.push({ path: `${p}.id`, message: `变量标识符「${id}」重复` });
    }
    const kind = rv.kind === 'series' ? 'series' : 'number';
    let role: VariableDef['role'] = rv.role === 'input' || rv.role === 'output' || rv.role === 'state' ? rv.role : 'state';
    if (kind === 'series' && role === 'input') role = 'output';
    const label = cleanText(rv.label ?? id, 21).trim() || id;
    if (label.length > 20) issues.push({ path: `${p}.label`, message: '变量显示名不能超过 20 个字符' });
    const num = (v: unknown, fallback: number, field: string) => {
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        issues.push({ path: `${p}.${field}`, message: '必须是有限数值' });
        return fallback;
      }
      if (Math.abs(v) > 1e6) {
        issues.push({ path: `${p}.${field}`, message: '数值超出允许范围（±1,000,000）' });
        return Math.sign(v) * 1e6;
      }
      return v;
    };
    let initial = 0;
    let min = 0;
    let max = 1;
    let step = 0.1;
    if (kind === 'number') {
      initial = num(rv.initial, 0, 'initial');
      min = num(rv.min, 0, 'min');
      max = num(rv.max, 10, 'max');
      step = num(rv.step, 0.1, 'step');
      if (min >= max) issues.push({ path: `${p}.min`, message: '最小值必须小于最大值' });
      if (step <= 0) issues.push({ path: `${p}.step`, message: '步长必须大于 0' });
      if (initial < min || initial > max) issues.push({ path: `${p}.initial`, message: '初始值必须位于最小值与最大值之间' });
    }
    const v: VariableDef = {
      id,
      label,
      kind,
      role,
      initial,
      min,
      max,
      step: Math.max(1e-6, step),
      unit: cleanText(rv.unit ?? '', 9).trim().slice(0, 8) || undefined,
    };
    if (id && !varById.has(id)) varById.set(id, v);
    if (!varById.has(id)) varById.set(id, v);
    variables.push(v);
  });

  const numericVars = new Set(variables.filter((v) => v.kind === 'number').map((v) => v.id));
  const seriesVars = new Set(variables.filter((v) => v.kind === 'series').map((v) => v.id));
  const rawBlocks = Array.isArray(input.blocks) ? input.blocks : [];
  if (rawBlocks.length > EXPERIMENT_LIMITS.maxBlocks) issues.push({ path: 'blocks', message: `模块最多 ${EXPERIMENT_LIMITS.maxBlocks} 个` });
  const blocks: ExperimentDef['blocks'] = [];
  const blockIds = new Set<string>();
  let outputCount = 0;

  rawBlocks.slice(0, EXPERIMENT_LIMITS.maxBlocks).forEach((rb, i) => {
    const p = `blocks[${i}]`;
    if (!isRecord(rb)) {
      issues.push({ path: p, message: '模块格式无效' });
      return;
    }
    let id = cleanText(rb.id, 40).trim() || makeId('b');
    if (blockIds.has(id)) id = `${id}_${i}`;
    blockIds.add(id);
    const blockType = rb.type;
    if (blockType === 'math') {
      const target = typeof rb.target === 'string' ? rb.target : '';
      if (!numericVars.has(target)) issues.push({ path: `${p}.target`, message: '数学模块的目标必须是已定义的数值变量' });
      const expression = validateExpr(rb.expression, `${p}.expression`, numericVars, issues);
      blocks.push({ id, type: 'math', target, expression });
    } else if (blockType === 'logic') {
      const left = validateExpr(rb.left, `${p}.left`, numericVars, issues);
      const right = validateExpr(rb.right, `${p}.right`, numericVars, issues);
      const op = rb.op as Comparator;
      if (!COMPARATORS.includes(op)) issues.push({ path: `${p}.op`, message: '比较运算符无效' });
      const target = typeof rb.target === 'string' ? rb.target : '';
      if (!numericVars.has(target)) issues.push({ path: `${p}.target`, message: '逻辑模块的赋值目标必须是已定义的数值变量' });
      const thenExpr = validateExpr(rb.thenExpr, `${p}.thenExpr`, numericVars, issues);
      const elseExpr = validateExpr(rb.elseExpr, `${p}.elseExpr`, numericVars, issues, true);
      blocks.push({ id, type: 'logic', left, op: COMPARATORS.includes(op) ? op : '>', right, target, thenExpr, elseExpr });
    } else if (blockType === 'event') {
      const left = validateExpr(rb.left, `${p}.left`, numericVars, issues);
      const right = validateExpr(rb.right, `${p}.right`, numericVars, issues);
      const op = rb.op as Comparator;
      if (!COMPARATORS.includes(op)) issues.push({ path: `${p}.op`, message: '比较运算符无效' });
      const message = cleanText(rb.message, 90).trim();
      if (!message) issues.push({ path: `${p}.message`, message: '事件提示不能为空' });
      if (message.length > 80) issues.push({ path: `${p}.message`, message: '事件提示不能超过 80 个字符' });
      blocks.push({ id, type: 'event', left, op: COMPARATORS.includes(op) ? op : '>', right, message, once: Boolean(rb.once) });
    } else if (blockType === 'data') {
      const target = typeof rb.target === 'string' ? rb.target : '';
      if (!seriesVars.has(target)) issues.push({ path: `${p}.target`, message: '数据模块的目标必须是已定义的序列变量' });
      const op = rb.op;
      if (op !== 'push' && op !== 'accumulate' && op !== 'mean') issues.push({ path: `${p}.op`, message: '数据操作无效' });
      const expression = validateExpr(rb.expression, `${p}.expression`, numericVars, issues);
      blocks.push({ id, type: 'data', target, op: op === 'accumulate' || op === 'mean' ? op : 'push', expression });
    } else if (blockType === 'output') {
      outputCount++;
      const title = cleanText(rb.title, 40).trim() || '输出';
      if (title.length > 30) issues.push({ path: `${p}.title`, message: '输出标题不能超过 30 个字符' });
      const rawSources = Array.isArray(rb.sources) ? rb.sources : [];
      const sources = rawSources.filter((s): s is string => typeof s === 'string' && (numericVars.has(s) || seriesVars.has(s)));
      if (sources.length === 0) issues.push({ path: `${p}.sources`, message: '输出模块至少需要选择 1 个变量' });
      if (sources.length > 6) issues.push({ path: `${p}.sources`, message: '单个输出最多选择 6 个变量' });
      const display = rb.display === 'readout' ? 'readout' : 'chart';
      blocks.push({ id, type: 'output', title, sources: sources.slice(0, 6), display });
    } else {
      issues.push({ path: `${p}.type`, message: '未知模块类型' });
    }
  });
  if (requireOutput && outputCount === 0) issues.push({ path: 'blocks', message: '至少需要 1 个输出模块，才能观察实验结果' });

  const rawSettings = isRecord(input.settings) ? input.settings : {};
  let tickMs = typeof rawSettings.tickMs === 'number' && Number.isFinite(rawSettings.tickMs) ? Math.round(rawSettings.tickMs) : 160;
  let maxTicks = typeof rawSettings.maxTicks === 'number' && Number.isFinite(rawSettings.maxTicks) ? Math.round(rawSettings.maxTicks) : 200;
  if (tickMs < EXPERIMENT_LIMITS.minTickMs || tickMs > EXPERIMENT_LIMITS.maxTickMs) {
    issues.push({ path: 'settings.tickMs', message: `每步间隔应在 ${EXPERIMENT_LIMITS.minTickMs}–${EXPERIMENT_LIMITS.maxTickMs} 毫秒之间` });
    tickMs = Math.max(EXPERIMENT_LIMITS.minTickMs, Math.min(EXPERIMENT_LIMITS.maxTickMs, tickMs));
  }
  if (maxTicks < EXPERIMENT_LIMITS.minTicks || maxTicks > EXPERIMENT_LIMITS.maxTicks) {
    issues.push({ path: 'settings.maxTicks', message: `最大步数应在 ${EXPERIMENT_LIMITS.minTicks}–${EXPERIMENT_LIMITS.maxTicks} 之间` });
    maxTicks = Math.max(EXPERIMENT_LIMITS.minTicks, Math.min(EXPERIMENT_LIMITS.maxTicks, maxTicks));
  }

  const id = typeof input.id === 'string' && /^[A-Za-z0-9_-]{3,48}$/.test(input.id) ? input.id : makeId('exp');
  const value: ExperimentDef = {
    schema: 'idea-lab-experiment',
    version: 1,
    id,
    title: title || '未命名实验',
    summary,
    instructions,
    type: type === 'logic' || type === 'data' ? type : 'dynamic',
    author,
    tags,
    variables: variables.slice(0, EXPERIMENT_LIMITS.maxVariables),
    blocks,
    settings: { tickMs, maxTicks, autoPlay: Boolean(rawSettings.autoPlay) },
    createdAt: typeof input.createdAt === 'string' ? input.createdAt.slice(0, 40) : undefined,
    updatedAt: typeof input.updatedAt === 'string' ? input.updatedAt.slice(0, 40) : undefined,
  };
  return { ok: issues.length === 0, issues, value };
}

/** Strip private edit tokens before exporting or sharing. */
export function publicExperiment(input: ExperimentDef | Record<string, unknown>): ExperimentDef {
  const def = input as ExperimentDef;
  return {
    schema: 'idea-lab-experiment',
    version: 1,
    id: def.id,
    title: def.title,
    summary: def.summary,
    instructions: def.instructions,
    type: def.type,
    author: def.author,
    tags: [...def.tags],
    variables: def.variables.map((v) => ({ ...v })),
    blocks: def.blocks.map((b) => ({ ...b })),
    settings: { ...def.settings },
    createdAt: def.createdAt,
    updatedAt: def.updatedAt,
  };
}

/* ---------------------------------- Runtime ---------------------------------- */

export interface EngineEvent {
  tick: number;
  message: string;
  blockId: string;
}

export type EngineStatus = 'idle' | 'running' | 'paused' | 'finished' | 'error';

export interface EngineState {
  def: ExperimentDef;
  tick: number;
  status: EngineStatus;
  vars: Record<string, number>;
  series: Record<string, number[]>;
  history: Record<string, number[]>;
  events: EngineEvent[];
  fired: Record<string, boolean>;
  error?: string;
  lastTouched?: string[];
  pulse: number;
}

export function createEngineState(def: ExperimentDef): EngineState {
  const vars: Record<string, number> = {};
  const series: Record<string, number[]> = {};
  const history: Record<string, number[]> = {};
  for (const v of def.variables) {
    if (v.kind === 'number') {
      vars[v.id] = v.initial;
      history[v.id] = [v.initial];
    } else {
      series[v.id] = [];
    }
  }
  return { def, tick: 0, status: 'idle', vars, series, history, events: [], fired: {}, pulse: 0 };
}

function evalChecked(expr: string, env: Record<string, number>): number {
  const value = evaluateAst(parseExpression(expr), env);
  if (!Number.isFinite(value)) throw new ExpressionError('计算得到非有限数值（除以零或溢出）');
  return value;
}

function clampToVar(v: VariableDef, value: number): number {
  if (!Number.isFinite(value)) throw new ExpressionError(`变量 ${v.id} 得到非有限数值`);
  return Math.min(v.max, Math.max(v.min, value));
}

function appendCapped(arr: number[] | undefined, value: number): number[] {
  const out = [...(arr ?? []), value];
  if (out.length > EXPERIMENT_LIMITS.maxSeriesLength) out.splice(0, out.length - EXPERIMENT_LIMITS.maxSeriesLength);
  return out;
}

/** Execute exactly one tick. Pure with respect to the previous state. */
export function stepEngine(state: EngineState): EngineState {
  if (state.status === 'error' || state.status === 'finished') return state;
  const def = state.def;
  const varById = new Map(def.variables.map((v) => [v.id, v]));
  const vars = { ...state.vars };
  const series: Record<string, number[]> = {};
  for (const [k, v] of Object.entries(state.series)) series[k] = v;
  const fired = { ...state.fired };
  const events = [...state.events];
  const touched: string[] = [];
  const tick = state.tick + 1;
  try {
    if (def.blocks.length === 0) throw new ExpressionError('实验中没有可执行模块');
    for (const block of def.blocks) {
      if (block.type === 'math') {
        const target = varById.get(block.target);
        if (!target || target.kind !== 'number') throw new ExpressionError(`目标变量 ${block.target} 无效`);
        vars[block.target] = clampToVar(target, evalChecked(block.expression, vars));
        touched.push(block.target);
      } else if (block.type === 'logic') {
        const left = evalChecked(block.left, vars);
        const right = evalChecked(block.right, vars);
        const cond = computeComparison(left, block.op, right);
        const target = varById.get(block.target);
        if (!target || target.kind !== 'number') throw new ExpressionError(`目标变量 ${block.target} 无效`);
        if (cond) {
          vars[block.target] = clampToVar(target, evalChecked(block.thenExpr, vars));
          touched.push(block.target);
        } else if (block.elseExpr.trim()) {
          vars[block.target] = clampToVar(target, evalChecked(block.elseExpr, vars));
          touched.push(block.target);
        }
      } else if (block.type === 'event') {
        const left = evalChecked(block.left, vars);
        const right = evalChecked(block.right, vars);
        if (computeComparison(left, block.op, right) && (!block.once || !fired[block.id])) {
          fired[block.id] = true;
          if (events.length < EXPERIMENT_LIMITS.maxEvents) events.push({ tick, message: block.message, blockId: block.id });
        }
      } else if (block.type === 'data') {
        const target = varById.get(block.target);
        if (!target || target.kind !== 'series') throw new ExpressionError(`序列变量 ${block.target} 无效`);
        const raw = evalChecked(block.expression, vars);
        const prev = series[block.target] ?? [];
        const last = prev.length ? prev[prev.length - 1] : 0;
        let next: number;
        if (block.op === 'push') next = raw;
        else if (block.op === 'accumulate') next = last + raw;
        else {
          const window = Math.max(1, Math.min(50, Math.round(raw)));
          const slice = [...prev, ...(block.op === 'mean' ? [] : [])].slice(-window);
          // For mean, the window uses previous series values; if empty, 0.
          next = slice.length ? slice.reduce((s, x) => s + x, 0) / slice.length : 0;
        }
        if (!Number.isFinite(next)) throw new ExpressionError(`序列 ${block.target} 得到非有限数值`);
        series[block.target] = appendCapped(prev, Math.min(1e9, Math.max(-1e9, next)));
        touched.push(block.target);
      } else if (block.type === 'output') {
        // Outputs are declarative; the runner reads them from state.
      }
    }
  } catch (e) {
    return {
      ...state,
      tick,
      status: 'error',
      vars,
      series,
      fired,
      events,
      error: `第 ${tick} 步：${e instanceof Error ? e.message : '运行错误'}`,
    };
  }
  const history: Record<string, number[]> = {};
  for (const v of def.variables) {
    if (v.kind === 'number') history[v.id] = appendCapped(state.history[v.id] ?? [v.initial], vars[v.id]);
  }
  const finished = tick >= def.settings.maxTicks;
  return {
    ...state,
    tick,
    status: finished ? 'finished' : state.status === 'idle' ? 'running' : state.status,
    vars,
    series,
    history,
    events,
    fired,
    error: undefined,
    lastTouched: touched,
    pulse: state.pulse + 1,
  };
}

export function setEngineInput(state: EngineState, varId: string, value: number): EngineState {
  const v = state.def.variables.find((x) => x.id === varId);
  if (!v || v.kind !== 'number' || v.role !== 'input') return state;
  if (!Number.isFinite(value)) return state;
  const clamped = Math.min(v.max, Math.max(v.min, value));
  const vars = { ...state.vars, [varId]: clamped };
  const history = { ...state.history };
  const hist = [...(history[varId] ?? [v.initial])];
  hist[hist.length - 1] = clamped;
  history[varId] = hist;
  return { ...state, vars, history };
}

export function seriesForOutput(state: EngineState, sourceId: string): number[] {
  if (state.history[sourceId]) return state.history[sourceId];
  if (state.series[sourceId]) return state.series[sourceId];
  return [];
}

/** Deterministic seeded PRNG for picking showcased experiments. */
export function stableHash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export type { PublicExperimentMeta };
