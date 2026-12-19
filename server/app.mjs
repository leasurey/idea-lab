// IDEA LAB sharing API — Express 5 + Node built-in SQLite.
// The server stores and moderates declarative experiment JSON only. It never executes uploaded content.

import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

const LIMITS = {
  maxTitle: 40,
  maxSummary: 300,
  maxInstructions: 1500,
  maxAuthor: 24,
  maxTags: 6,
  maxTagLength: 16,
  maxVariables: 20,
  maxBlocks: 40,
  maxExprLength: 120,
  minTickMs: 60,
  maxTickMs: 1000,
  minTicks: 20,
  maxTicks: 500,
  maxEvents: 80,
};

const FUNCTIONS = new Set([
  'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh',
  'exp', 'ln', 'log', 'log10', 'log2', 'sqrt', 'cbrt', 'abs', 'sign',
  'floor', 'ceil', 'round', 'min', 'max', 'pow', 'atan2', 'clamp', 'mod',
]);
const CONSTANTS = new Set(['pi', 'e', 'tau']);
const RESERVED = new Set([...FUNCTIONS, ...CONSTANTS]);
const COMPARATORS = new Set(['>', '>=', '<', '<=', '==', '!=']);
const DATA_OPS = new Set(['push', 'accumulate', 'mean']);
const TYPES = new Set(['dynamic', 'logic', 'data']);
const REPORT_REASONS = new Set(['不当内容', '抄袭或冒用', '恶意或误导性内容', '其他']);

// A deliberately small first-pass moderation list. Admins can review reported content in the console.
const BLOCKED_TERMS = [
  '色情', '裸聊', '约炮', '赌博', '博彩', '洗钱', '毒品', '冰毒', '海洛因', '大麻',
  '枪支', '弹药', '炸药', '恐怖袭击', '自杀', '自残', '虐待', '诈骗', '钓鱼网站',
  '木马病毒', '勒索软件', '代考', '刷单', '非法集资', '高利贷', '人口贩卖', '儿童性',
];
const URL_PATTERN = /(https?:\/\/|www\.[a-z0-9-]+|[a-z0-9-]+\.(?:com|cn|net|org|io|xyz|top|ru|info|site)\b)/i;

function nowIso() {
  return new Date().toISOString();
}

function sha256(text) {
  return createHash('sha256').update(String(text)).digest('hex');
}

function randomId(prefix, bytes = 9) {
  return `${prefix}_${randomBytes(bytes).toString('base64url').replace(/[-_]/g, '').slice(0, 12)}`;
}

function safeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const ba = Buffer.from(a, 'hex');
  const bb = Buffer.from(b, 'hex');
  return ba.length === bb.length && ba.length > 0 && timingSafeEqual(ba, bb);
}

function cleanText(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').slice(0, maxLength);
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validIdPattern(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{4,64}$/.test(value);
}

/* ----------------------------- Server-side validation ----------------------------- */

function validateExpression(expr, numericVars, allowEmpty = false) {
  const s = cleanText(expr, LIMITS.maxExprLength + 1).trim();
  if (!s) {
    if (allowEmpty) return { value: '' };
    return { error: '表达式不能为空' };
  }
  if (s.length > LIMITS.maxExprLength) return { error: `表达式不能超过 ${LIMITS.maxExprLength} 个字符` };
  if (!/^[0-9A-Za-z_+\-*/^().,\s]+$/.test(s)) {
    return { error: '表达式只能包含数字、变量、运算符、括号、逗号和内置函数' };
  }
  let depth = 0;
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (depth < 0) return { error: '表达式括号不匹配' };
  }
  if (depth !== 0) return { error: '表达式括号不匹配' };

  const idRe = /[A-Za-z_][A-Za-z0-9_]*/g;
  let match;
  while ((match = idRe.exec(s))) {
    const id = match[0];
    const lower = id.toLowerCase();
    const after = s.slice(idRe.lastIndex);
    const before = s.slice(0, match.index);
    // A numeric literal glued to an identifier (e.g. 2x) is valid implicit multiplication;
    // digits glued to the end of an identifier were already consumed by idRe as part of the id.
    if (CONSTANTS.has(lower)) {
      if (after.trimStart().startsWith('(')) return { error: `常量「${id}」不能像函数一样调用` };
      continue;
    }
    if (FUNCTIONS.has(lower)) {
      if (!after.trimStart().startsWith('(')) return { error: `函数「${id}」后缺少括号` };
      continue;
    }
    if (!numericVars.has(id)) return { error: `表达式引用了未定义的数值变量「${id}」或不允许的名称` };
    if (after.trimStart().startsWith('(')) return { error: `变量「${id}」不能作为函数调用` };
    if (before.endsWith('.')) return { error: '表达式包含不允许的访问语法' };
  }
  return { value: s };
}

/** Validate and sanitize an untrusted experiment definition on the server. */
export function validateExperimentServer(input) {
  if (!isRecord(input)) return { ok: false, error: '实验定义必须是一个 JSON 对象。' };
  if (input.schema !== 'idea-lab-experiment') return { ok: false, error: 'schema 必须为 idea-lab-experiment。' };
  if (input.version !== 1) return { ok: false, error: '仅支持版本 1 的实验定义。' };
  if (!TYPES.has(input.type)) return { ok: false, error: '实验类型应为 dynamic、logic 或 data。' };

  const title = cleanText(input.title, LIMITS.maxTitle + 1).trim();
  if (!title) return { ok: false, error: '请填写实验标题。' };
  if (title.length > LIMITS.maxTitle) return { ok: false, error: `实验标题不能超过 ${LIMITS.maxTitle} 个字符。` };

  const summary = cleanText(input.summary, LIMITS.maxSummary + 1).trim();
  if (!summary) return { ok: false, error: '请填写实验简介。' };
  if (summary.length > LIMITS.maxSummary) return { ok: false, error: `实验简介不能超过 ${LIMITS.maxSummary} 个字符。` };

  const instructions = cleanText(input.instructions ?? '', LIMITS.maxInstructions + 1).trim();
  if (instructions.length > LIMITS.maxInstructions) return { ok: false, error: `操作说明不能超过 ${LIMITS.maxInstructions} 个字符。` };

  const author = cleanText(input.author ?? '', LIMITS.maxAuthor + 1).trim() || '匿名研究员';
  if (author.length > LIMITS.maxAuthor) return { ok: false, error: `作者署名不能超过 ${LIMITS.maxAuthor} 个字符。` };

  if (input.tags !== undefined && !Array.isArray(input.tags)) return { ok: false, error: '标签必须是数组。' };
  const rawTags = Array.isArray(input.tags) ? input.tags : [];
  if (rawTags.length > LIMITS.maxTags) return { ok: false, error: `标签最多 ${LIMITS.maxTags} 个。` };
  const tags = [];
  for (const rawTag of rawTags) {
    const tag = cleanText(rawTag, LIMITS.maxTagLength + 1).trim().replace(/^#/, '');
    if (!tag) return { ok: false, error: '标签不能为空。' };
    if (tag.length > LIMITS.maxTagLength) return { ok: false, error: `单个标签不能超过 ${LIMITS.maxTagLength} 个字符。` };
    if (!tags.includes(tag)) tags.push(tag);
  }

  if (!Array.isArray(input.variables) || input.variables.length === 0) return { ok: false, error: '至少需要 1 个变量。' };
  if (input.variables.length > LIMITS.maxVariables) return { ok: false, error: `变量最多 ${LIMITS.maxVariables} 个。` };

  const variables = [];
  const varById = new Map();
  for (const rv of input.variables) {
    if (!isRecord(rv)) return { ok: false, error: '变量格式无效。' };
    const id = typeof rv.id === 'string' ? rv.id.trim() : '';
    if (!/^[A-Za-z_][A-Za-z0-9_]{0,15}$/.test(id)) return { ok: false, error: '变量标识符须以字母或下划线开头，仅含字母、数字、下划线，最长 16 字符。' };
    if (RESERVED.has(id.toLowerCase())) return { ok: false, error: `变量标识符「${id}」是保留名称。` };
    if (varById.has(id)) return { ok: false, error: `变量标识符「${id}」重复。` };
    const kind = rv.kind === 'series' ? 'series' : 'number';
    let role = rv.role === 'input' || rv.role === 'output' || rv.role === 'state' ? rv.role : 'state';
    if (kind === 'series' && role === 'input') role = 'output';
    const label = cleanText(rv.label ?? id, 21).trim() || id;
    if (label.length > 20) return { ok: false, error: `变量「${id}」的显示名不能超过 20 个字符。` };
    const numeric = (v, fallback, field) => {
      if (typeof v !== 'number' || !Number.isFinite(v)) return { error: `变量「${id}」的 ${field} 必须是有限数值。` };
      if (Math.abs(v) > 1e6) return { error: `变量「${id}」的 ${field} 超出允许范围（±1,000,000）。` };
      return { value: v };
    };
    let initial = 0;
    let min = 0;
    let max = 0;
    let step = 1;
    if (kind === 'number') {
      const fields = [
        ['initial', rv.initial, 0],
        ['min', rv.min, 0],
        ['max', rv.max, 10],
        ['step', rv.step, 0.1],
      ];
      const parsed = {};
      for (const [name, raw, fallback] of fields) {
        const res = numeric(raw, fallback, name);
        if (res.error) return { ok: false, error: res.error };
        parsed[name] = res.value;
      }
      initial = parsed.initial;
      min = parsed.min;
      max = parsed.max;
      step = parsed.step;
      if (min >= max) return { ok: false, error: `变量「${id}」的最小值必须小于最大值。` };
      if (step <= 0) return { ok: false, error: `变量「${id}」的步长必须大于 0。` };
      if (initial < min || initial > max) return { ok: false, error: `变量「${id}」的初始值必须位于最小值与最大值之间。` };
    }
    const variable = {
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
    varById.set(id, variable);
    variables.push(variable);
  }

  const numericVars = new Set(variables.filter((v) => v.kind === 'number').map((v) => v.id));
  const seriesVars = new Set(variables.filter((v) => v.kind === 'series').map((v) => v.id));

  if (!Array.isArray(input.blocks)) return { ok: false, error: '模块列表必须是数组。' };
  if (input.blocks.length > LIMITS.maxBlocks) return { ok: false, error: `模块最多 ${LIMITS.maxBlocks} 个。` };

  const blocks = [];
  const blockIds = new Set();
  let outputCount = 0;
  for (let i = 0; i < input.blocks.length; i++) {
    const rb = input.blocks[i];
    if (!isRecord(rb)) return { ok: false, error: `第 ${i + 1} 个模块格式无效。` };
    let id = cleanText(rb.id, 40).trim() || `b${i + 1}`;
    if (blockIds.has(id)) id = `${id}_${i}`;
    blockIds.add(id);
    if (rb.type === 'math') {
      if (!numericVars.has(rb.target)) return { ok: false, error: `第 ${i + 1} 个数学模块的目标必须是已定义的数值变量。` };
      const expr = validateExpression(rb.expression, numericVars);
      if (expr.error) return { ok: false, error: `第 ${i + 1} 个模块的表达式无效：${expr.error}` };
      blocks.push({ id, type: 'math', target: rb.target, expression: expr.value });
    } else if (rb.type === 'logic') {
      const left = validateExpression(rb.left, numericVars);
      if (left.error) return { ok: false, error: `第 ${i + 1} 个逻辑模块的左表达式无效：${left.error}` };
      const right = validateExpression(rb.right, numericVars);
      if (right.error) return { ok: false, error: `第 ${i + 1} 个逻辑模块的右表达式无效：${right.error}` };
      if (!COMPARATORS.has(rb.op)) return { ok: false, error: `第 ${i + 1} 个逻辑模块的比较运算符无效。` };
      if (!numericVars.has(rb.target)) return { ok: false, error: `第 ${i + 1} 个逻辑模块的赋值目标必须是已定义的数值变量。` };
      const thenExpr = validateExpression(rb.thenExpr, numericVars);
      if (thenExpr.error) return { ok: false, error: `第 ${i + 1} 个逻辑模块的成立分支无效：${thenExpr.error}` };
      const elseExpr = validateExpression(rb.elseExpr, numericVars, true);
      if (elseExpr.error) return { ok: false, error: `第 ${i + 1} 个逻辑模块的否则分支无效：${elseExpr.error}` };
      blocks.push({ id, type: 'logic', left: left.value, op: rb.op, right: right.value, target: rb.target, thenExpr: thenExpr.value, elseExpr: elseExpr.value });
    } else if (rb.type === 'event') {
      const left = validateExpression(rb.left, numericVars);
      if (left.error) return { ok: false, error: `第 ${i + 1} 个事件模块的左表达式无效：${left.error}` };
      const right = validateExpression(rb.right, numericVars);
      if (right.error) return { ok: false, error: `第 ${i + 1} 个事件模块的右表达式无效：${right.error}` };
      if (!COMPARATORS.has(rb.op)) return { ok: false, error: `第 ${i + 1} 个事件模块的比较运算符无效。` };
      const message = cleanText(rb.message, 90).trim();
      if (!message) return { ok: false, error: `第 ${i + 1} 个事件模块的提示文字不能为空。` };
      if (message.length > 80) return { ok: false, error: `第 ${i + 1} 个事件模块的提示文字不能超过 80 个字符。` };
      blocks.push({ id, type: 'event', left: left.value, op: rb.op, right: right.value, message, once: Boolean(rb.once) });
    } else if (rb.type === 'data') {
      if (!seriesVars.has(rb.target)) return { ok: false, error: `第 ${i + 1} 个数据模块的目标必须是已定义的序列变量。` };
      if (!DATA_OPS.has(rb.op)) return { ok: false, error: `第 ${i + 1} 个数据模块的操作无效。` };
      const expr = validateExpression(rb.expression, numericVars);
      if (expr.error) return { ok: false, error: `第 ${i + 1} 个数据模块的表达式无效：${expr.error}` };
      blocks.push({ id, type: 'data', target: rb.target, op: rb.op, expression: expr.value });
    } else if (rb.type === 'output') {
      outputCount++;
      const blockTitle = cleanText(rb.title, 40).trim() || '输出';
      if (blockTitle.length > 30) return { ok: false, error: `第 ${i + 1} 个输出模块的标题不能超过 30 个字符。` };
      if (!Array.isArray(rb.sources)) return { ok: false, error: `第 ${i + 1} 个输出模块缺少数据来源。` };
      const rawSources = rb.sources.filter((s) => typeof s === 'string');
      const sources = [];
      for (const s of rawSources) {
        if (!numericVars.has(s) && !seriesVars.has(s)) return { ok: false, error: `第 ${i + 1} 个输出模块引用了未定义的变量「${s}」。` };
        if (!sources.includes(s)) sources.push(s);
      }
      if (sources.length === 0) return { ok: false, error: `第 ${i + 1} 个输出模块至少需要选择 1 个变量。` };
      if (sources.length > 6) return { ok: false, error: `第 ${i + 1} 个输出模块最多选择 6 个变量。` };
      blocks.push({ id, type: 'output', title: blockTitle, sources, display: rb.display === 'readout' ? 'readout' : 'chart' });
    } else {
      return { ok: false, error: `第 ${i + 1} 个模块类型未知。` };
    }
  }
  if (outputCount === 0) return { ok: false, error: '至少需要 1 个输出模块，才能观察实验结果。' };

  if (input.settings !== undefined && !isRecord(input.settings)) return { ok: false, error: '运行设置格式无效。' };
  const rawSettings = isRecord(input.settings) ? input.settings : {};
  const tickMs = typeof rawSettings.tickMs === 'number' && Number.isFinite(rawSettings.tickMs) ? Math.round(rawSettings.tickMs) : 160;
  const maxTicks = typeof rawSettings.maxTicks === 'number' && Number.isFinite(rawSettings.maxTicks) ? Math.round(rawSettings.maxTicks) : 200;
  if (tickMs < LIMITS.minTickMs || tickMs > LIMITS.maxTickMs) return { ok: false, error: `每步间隔应在 ${LIMITS.minTickMs}–${LIMITS.maxTickMs} 毫秒之间。` };
  if (maxTicks < LIMITS.minTicks || maxTicks > LIMITS.maxTicks) return { ok: false, error: `最大步数应在 ${LIMITS.minTicks}–${LIMITS.maxTicks} 之间。` };

  const id = typeof input.id === 'string' && /^[A-Za-z0-9_-]{3,48}$/.test(input.id) ? input.id : randomId('exp');
  const value = {
    schema: 'idea-lab-experiment',
    version: 1,
    id,
    title,
    summary,
    instructions,
    type: input.type,
    author,
    tags,
    variables,
    blocks,
    settings: { tickMs, maxTicks, autoPlay: Boolean(rawSettings.autoPlay) },
    createdAt: typeof input.createdAt === 'string' ? input.createdAt.slice(0, 40) : undefined,
    updatedAt: typeof input.updatedAt === 'string' ? input.updatedAt.slice(0, 40) : undefined,
  };
  return { ok: true, value };
}

/** Basic content moderation for public sharing. */
function moderateExperiment(def) {
  const haystack = [def.title, def.summary, def.instructions, def.author, ...def.tags].join('\n');
  const lowered = haystack.toLowerCase();
  if (URL_PATTERN.test(haystack)) {
    return '公开实验的标题、简介、说明、署名或标签中不能包含外部链接或网址。';
  }
  for (const term of BLOCKED_TERMS) {
    if (lowered.includes(term)) {
      return '公开内容包含不适合展示的词语（涉及危险行为、欺诈、成人内容或其他违规主题），请修改后再发布。';
    }
  }
  return null;
}

/* ---------------------------------- Database ---------------------------------- */

function openDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    try {
      db.exec('PRAGMA journal_mode = WAL;');
    } catch {
      /* WAL is best-effort */
    }
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS experiments (
      id TEXT PRIMARY KEY,
      creator_id TEXT NOT NULL,
      edit_token_hash TEXT NOT NULL,
      definition_json TEXT NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      author TEXT NOT NULL,
      type TEXT NOT NULL,
      tags_json TEXT NOT NULL,
      definition_version INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'visible' CHECK (status IN ('visible','hidden','removed')),
      favorites INTEGER NOT NULL DEFAULT 0,
      runs INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS favorites (
      experiment_id TEXT NOT NULL,
      client_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (experiment_id, client_id),
      FOREIGN KEY (experiment_id) REFERENCES experiments(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      experiment_id TEXT NOT NULL,
      experiment_title TEXT NOT NULL,
      reason TEXT NOT NULL,
      detail TEXT NOT NULL,
      reporter TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL,
      UNIQUE (experiment_id, reporter)
    );
    CREATE INDEX IF NOT EXISTS idx_reports_experiment ON reports(experiment_id);
    CREATE INDEX IF NOT EXISTS idx_experiments_status ON experiments(status, created_at);
  `);
  return db;
}

function parseJson(text, fallback) {
  try {
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

function rowToRemote(row, includeDefinition = true) {
  const out = {
    id: row.id,
    title: row.title,
    summary: row.summary,
    author: row.author,
    type: row.type,
    tags: parseJson(row.tags_json, []),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    favorites: row.favorites,
    runs: row.runs,
    status: row.status,
    source: 'remote',
    definitionVersion: row.definition_version,
  };
  if (includeDefinition) out.definition = parseJson(row.definition_json, null);
  return out;
}

function rowToReport(row) {
  return {
    id: row.id,
    experimentId: row.experiment_id,
    experimentTitle: row.experiment_title,
    reason: row.reason,
    detail: row.detail,
    createdAt: row.created_at,
    reporter: row.reporter,
    status: row.status,
  };
}

/* ----------------------------------- App ----------------------------------- */

export function createIdeaApp(options = {}) {
  const env = process.env;
  const rawDbPath = options.dbPath ?? env.DB_PATH ?? path.join(__dirname, 'data', 'ideaLab.sqlite');
  const dbPath = rawDbPath === ':memory:' || path.isAbsolute(rawDbPath) ? rawDbPath : path.resolve(ROOT_DIR, rawDbPath);
  const rawDistDir = options.distDir ?? env.DIST_DIR ?? path.join(ROOT_DIR, 'dist');
  const distDir = path.isAbsolute(rawDistDir) ? rawDistDir : path.resolve(ROOT_DIR, rawDistDir);
  const configuredAdmin = options.adminToken !== undefined ? options.adminToken : env.ADMIN_TOKEN;
  const adminToken = typeof configuredAdmin === 'string' ? configuredAdmin.trim() : '';
  const adminEnabled = adminToken.length >= 8;
  const configuredOrigins = options.corsOrigins ?? env.CORS_ORIGINS ?? 'http://127.0.0.1:5173,http://localhost:5173';
  const corsOrigins = configuredOrigins.split(',').map((s) => s.trim()).filter(Boolean);

  const db = openDatabase(dbPath);
  const app = express();
  app.disable('x-powered-by');
  if (env.TRUST_PROXY === '1') app.set('trust proxy', 1);

  // Security headers + CORS for separately hosted frontends.
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    const origin = req.headers.origin;
    if (origin && (corsOrigins.includes('*') || corsOrigins.includes(origin))) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-creator-id, x-client-id, x-edit-token, x-admin-token');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    }
    next();
  });

  // Minimal in-memory rate limiter (per IP + bucket). Suitable for a single-process deployment.
  const buckets = new Map();
  function rateLimit(bucket, max, windowMs) {
    return (req, res, next) => {
      const now = Date.now();
      const key = `${bucket}:${req.ip || 'unknown'}`;
      let entry = buckets.get(key);
      if (!entry || entry.resetAt <= now) {
        entry = { count: 0, resetAt: now + windowMs };
        buckets.set(key, entry);
      }
      entry.count += 1;
      if (entry.count > max) {
        const retry = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
        res.setHeader('Retry-After', String(retry));
        res.status(429).json({ error: '操作过于频繁，请稍后再试。' });
        return;
      }
      if (buckets.size > 5000) {
        for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
      }
      next();
    };
  }

  app.use(express.json({ limit: '80kb' }));

  // API 404 helper / consistent error shape.
  const apiError = (res, status, error) => res.status(status).json({ error });

  const readExperiment = (id) => db.prepare('SELECT * FROM experiments WHERE id = ?').get(id);
  const reportCount = (id) => db.prepare('SELECT COUNT(*) AS c FROM reports WHERE experiment_id = ?').get(id)?.c ?? 0;

  const requireAdmin = (req, res, next) => {
    if (!adminEnabled) {
      apiError(res, 503, '管理员功能未启用：请先在服务端设置至少 8 个字符的 ADMIN_TOKEN 环境变量并重启服务。');
      return;
    }
    const supplied = typeof req.headers['x-admin-token'] === 'string' ? req.headers['x-admin-token'] : '';
    const a = Buffer.from(sha256(supplied), 'hex');
    const b = Buffer.from(sha256(adminToken), 'hex');
    if (!supplied || !timingSafeEqual(a, b)) {
      apiError(res, 401, '管理令牌无效或未提供。');
      return;
    }
    next();
  };

  const verifyEditToken = (row, req) => {
    const supplied = typeof req.headers['x-edit-token'] === 'string' ? req.headers['x-edit-token'] : '';
    return supplied.length > 0 && safeEqualHex(sha256(supplied), row.edit_token_hash);
  };

  /* ---------------------------------- Health --------------------------------- */

  app.get('/api/health', (req, res) => {
    res.json({ ok: true, service: 'idea-lab-api', admin: adminEnabled, time: nowIso() });
  });

  /* -------------------------------- Experiments ------------------------------- */

  app.get('/api/experiments', rateLimit('list', 600, 60_000), (req, res) => {
    const sort = req.query.sort === 'popular' ? 'popular' : 'new';
    const limitRaw = Number.parseInt(String(req.query.limit ?? '60'), 10);
    const offsetRaw = Number.parseInt(String(req.query.offset ?? '0'), 10);
    const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(60, limitRaw)) : 60;
    const offset = Number.isFinite(offsetRaw) ? Math.max(0, Math.min(100_000, offsetRaw)) : 0;
    const order = sort === 'popular' ? 'favorites DESC, runs DESC, created_at DESC' : 'created_at DESC';
    const rows = db.prepare(`SELECT * FROM experiments WHERE status = 'visible' ORDER BY ${order} LIMIT ? OFFSET ?`).all(limit, offset);
    res.json({ experiments: rows.map((r) => rowToRemote(r, true)), sort, limit, offset });
  });

  app.post('/api/experiments', rateLimit('create', 30, 10 * 60_000), (req, res) => {
    const creatorId = req.headers['x-creator-id'];
    if (!validIdPattern(creatorId)) {
      apiError(res, 400, '缺少有效的创作者标识（x-creator-id）。');
      return;
    }
    const raw = isRecord(req.body) && 'experiment' in req.body ? req.body.experiment : req.body;
    const checked = validateExperimentServer(raw);
    if (!checked.ok) {
      apiError(res, 422, checked.error);
      return;
    }
    const def = checked.value;
    const moderationError = moderateExperiment(def);
    if (moderationError) {
      apiError(res, 422, moderationError);
      return;
    }
    const editToken = randomBytes(32).toString('base64url');
    const now = nowIso();
    let id = randomId('exp');
    while (readExperiment(id)) id = randomId('exp');
    def.id = id;
    def.createdAt = now;
    def.updatedAt = now;
    db.prepare(`
      INSERT INTO experiments (id, creator_id, edit_token_hash, definition_json, title, summary, author, type, tags_json, definition_version, status, favorites, runs, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'visible', 0, 0, ?, ?)
    `).run(id, creatorId, sha256(editToken), JSON.stringify(def), def.title, def.summary, def.author, def.type, JSON.stringify(def.tags), now, now);
    const row = readExperiment(id);
    res.status(201).json({ id, editToken, experiment: rowToRemote(row, true) });
  });

  app.get('/api/experiments/:id', rateLimit('read', 900, 60_000), (req, res) => {
    const row = readExperiment(req.params.id);
    if (!row || row.status !== 'visible') {
      apiError(res, 404, '实验不存在，或已被发布者撤回、被管理员隐藏。');
      return;
    }
    res.json({ experiment: rowToRemote(row, true) });
  });

  app.put('/api/experiments/:id', rateLimit('update', 60, 10 * 60_000), (req, res) => {
    const row = readExperiment(req.params.id);
    if (!row) {
      apiError(res, 404, '实验不存在，或已被撤回。');
      return;
    }
    if (!verifyEditToken(row, req)) {
      apiError(res, 403, '编辑凭据无效，只有发布者可以更新这份实验。');
      return;
    }
    const raw = isRecord(req.body) && 'experiment' in req.body ? req.body.experiment : req.body;
    const checked = validateExperimentServer(raw);
    if (!checked.ok) {
      apiError(res, 422, checked.error);
      return;
    }
    const def = checked.value;
    const moderationError = moderateExperiment(def);
    if (moderationError) {
      apiError(res, 422, moderationError);
      return;
    }
    const now = nowIso();
    def.id = row.id;
    def.createdAt = row.created_at;
    def.updatedAt = now;
    db.prepare(`
      UPDATE experiments SET definition_json = ?, title = ?, summary = ?, author = ?, type = ?, tags_json = ?,
        definition_version = definition_version + 1, updated_at = ?
      WHERE id = ?
    `).run(JSON.stringify(def), def.title, def.summary, def.author, def.type, JSON.stringify(def.tags), now, row.id);
    res.json({ ok: true, updatedAt: now, definitionVersion: row.definition_version + 1 });
  });

  app.delete('/api/experiments/:id', rateLimit('delete', 30, 10 * 60_000), (req, res) => {
    const row = readExperiment(req.params.id);
    if (!row) {
      apiError(res, 404, '实验不存在，或已被撤回。');
      return;
    }
    if (!verifyEditToken(row, req)) {
      apiError(res, 403, '编辑凭据无效，只有发布者可以撤回这份实验。');
      return;
    }
    db.exec('BEGIN');
    try {
      db.prepare('DELETE FROM reports WHERE experiment_id = ?').run(row.id);
      db.prepare('DELETE FROM favorites WHERE experiment_id = ?').run(row.id);
      db.prepare('DELETE FROM experiments WHERE id = ?').run(row.id);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    res.json({ ok: true });
  });

  app.post('/api/experiments/:id/favorite', rateLimit('favorite', 300, 60_000), (req, res) => {
    const clientId = req.headers['x-client-id'];
    if (!validIdPattern(clientId)) {
      apiError(res, 400, '缺少有效的访问者标识（x-client-id）。');
      return;
    }
    const row = readExperiment(req.params.id);
    if (!row || row.status !== 'visible') {
      apiError(res, 404, '实验不存在或当前不可访问。');
      return;
    }
    const on = !(isRecord(req.body) && req.body.on === false);
    if (on) {
      db.prepare('INSERT OR IGNORE INTO favorites (experiment_id, client_id, created_at) VALUES (?, ?, ?)').run(row.id, clientId, nowIso());
    } else {
      db.prepare('DELETE FROM favorites WHERE experiment_id = ? AND client_id = ?').run(row.id, clientId);
    }
    const count = db.prepare('SELECT COUNT(*) AS c FROM favorites WHERE experiment_id = ?').get(row.id)?.c ?? 0;
    db.prepare('UPDATE experiments SET favorites = ? WHERE id = ?').run(count, row.id);
    res.json({ favorites: count, on });
  });

  app.post('/api/experiments/:id/run', rateLimit('run', 600, 60_000), (req, res) => {
    const row = readExperiment(req.params.id);
    if (!row || row.status !== 'visible') {
      apiError(res, 404, '实验不存在或当前不可访问。');
      return;
    }
    db.prepare('UPDATE experiments SET runs = runs + 1 WHERE id = ?').run(row.id);
    const updated = readExperiment(row.id);
    res.json({ ok: true, runs: updated.runs });
  });

  app.post('/api/experiments/:id/report', rateLimit('report', 120, 10 * 60_000), (req, res) => {
    const clientId = req.headers['x-client-id'];
    if (!validIdPattern(clientId)) {
      apiError(res, 400, '缺少有效的访问者标识（x-client-id）。');
      return;
    }
    const row = readExperiment(req.params.id);
    if (!row) {
      apiError(res, 404, '实验不存在或已被删除。');
      return;
    }
    const body = isRecord(req.body) ? req.body : {};
    const reason = cleanText(body.reason, 41).trim();
    const detail = cleanText(body.detail ?? '', 301).trim();
    if (!reason) {
      apiError(res, 400, '请选择举报原因。');
      return;
    }
    if (reason.length > 40 || detail.length > 300) {
      apiError(res, 422, '举报内容过长。');
      return;
    }
    if (row.status !== 'visible') {
      res.json({ reports: reportCount(row.id), hidden: true, alreadyHidden: true });
      return;
    }
    const existing = db.prepare('SELECT id FROM reports WHERE experiment_id = ? AND reporter = ?').get(row.id, clientId);
    if (!existing) {
      db.prepare('INSERT INTO reports (id, experiment_id, experiment_title, reason, detail, reporter, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
        randomId('rep'),
        row.id,
        row.title,
        reason,
        detail,
        clientId,
        'open',
        nowIso(),
      );
      const count = reportCount(row.id);
      if (count >= 3) {
        db.exec('BEGIN');
        try {
          db.prepare("UPDATE experiments SET status = 'hidden' WHERE id = ?").run(row.id);
          db.prepare("UPDATE reports SET status = 'resolved' WHERE experiment_id = ?").run(row.id);
          db.exec('COMMIT');
        } catch (e) {
          db.exec('ROLLBACK');
          throw e;
        }
        res.json({ reports: count, hidden: true });
        return;
      }
      res.json({ reports: count, hidden: false });
      return;
    }
    res.json({ reports: reportCount(row.id), hidden: false, duplicate: true });
  });

  /* ----------------------------------- Admin ---------------------------------- */

  app.get('/api/admin/experiments', rateLimit('admin', 300, 60_000), requireAdmin, (req, res) => {
    const rows = db.prepare('SELECT * FROM experiments ORDER BY updated_at DESC LIMIT 500').all();
    const reportRows = db.prepare(`
      SELECT r.id, r.experiment_id, COALESCE(e.title, r.experiment_title) AS experiment_title, r.reason, r.detail, r.created_at, r.reporter, r.status
      FROM reports r LEFT JOIN experiments e ON e.id = r.experiment_id
      ORDER BY r.created_at DESC LIMIT 1000
    `).all();
    res.json({ experiments: rows.map((r) => rowToRemote(r, true)), reports: reportRows.map(rowToReport) });
  });

  app.patch('/api/admin/experiments/:id', rateLimit('admin', 300, 60_000), requireAdmin, (req, res) => {
    const status = isRecord(req.body) ? req.body.status : null;
    if (status !== 'visible' && status !== 'hidden' && status !== 'removed') {
      apiError(res, 400, '状态只能是 visible、hidden 或 removed。');
      return;
    }
    const row = readExperiment(req.params.id);
    if (!row) {
      apiError(res, 404, '实验不存在。');
      return;
    }
    db.exec('BEGIN');
    try {
      db.prepare('UPDATE experiments SET status = ?, updated_at = ? WHERE id = ?').run(status, nowIso(), row.id);
      if (status === 'hidden' || status === 'removed') {
        db.prepare("UPDATE reports SET status = 'resolved' WHERE experiment_id = ?").run(row.id);
      } else {
        db.prepare("UPDATE reports SET status = 'open' WHERE experiment_id = ?").run(row.id);
      }
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    res.json({ ok: true, status });
  });

  app.delete('/api/admin/experiments/:id', rateLimit('admin', 300, 60_000), requireAdmin, (req, res) => {
    const row = readExperiment(req.params.id);
    if (!row) {
      apiError(res, 404, '实验不存在。');
      return;
    }
    db.exec('BEGIN');
    try {
      db.prepare('DELETE FROM reports WHERE experiment_id = ?').run(row.id);
      db.prepare('DELETE FROM favorites WHERE experiment_id = ?').run(row.id);
      db.prepare('DELETE FROM experiments WHERE id = ?').run(row.id);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    res.json({ ok: true });
  });

  // Unknown API routes keep JSON shape.
  app.use('/api', (req, res) => {
    apiError(res, 404, '接口不存在。');
  });

  /* ---------------------------- Static frontend (dist) ---------------------------- */

  const indexFile = path.join(distDir, 'index.html');
  if (fs.existsSync(indexFile)) {
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders(res, filePath) {
          if (/[\\/]assets[\\/]/.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      }),
    );
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      if (req.path.startsWith('/api') || !req.accepts('html')) {
        next();
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexFile);
    });
  } else {
    app.get('/', (req, res) => {
      res
        .status(200)
        .type('text/plain; charset=utf-8')
        .send('IDEA LAB API 正在运行。前端构建目录 dist 尚未生成：请先执行 npm run build，然后重新启动服务，或使用 npm run dev 进行开发。');
    });
  }

  // JSON error handler (including malformed JSON bodies and oversized payloads).
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    if (err?.type === 'entity.too.large') {
      apiError(res, 413, '请求内容过大（上限 80 KB）。');
      return;
    }
    if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && 'body' in err)) {
      apiError(res, 400, '请求体不是有效的 JSON。');
      return;
    }
    console.error('[api] unexpected error:', err?.message || err);
    apiError(res, 500, '服务器内部错误，请稍后再试。');
  });

  function close() {
    try {
      db.close();
    } catch {
      /* already closed */
    }
  }

  return { app, db, close, adminEnabled, dbPath, distDir };
}

export default createIdeaApp;
