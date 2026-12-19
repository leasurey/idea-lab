import type { CustomExperiment } from './creator/types';
import { validateExperiment, publicExperiment } from './creator/engine';
import { EVIDENCE_BY_ID, ENDINGS, STORY_ACTS } from './story';
import type { EndingId, ExperimentLog, FlagValue, GameState, Hypothesis, LabId, SaveFile, ThemeSetting } from './types';

export const SAVE_KEY = 'idea-lab-save-v1';
export const BACKUP_KEY = 'idea-lab-save-backup-v1';
export const MAX_LOGS = 300;
export const MAX_HYPOTHESES = 200;
export const MAX_CUSTOM = 60;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function makeResearcherId(): string {
  try {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return `R-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  } catch {
    /* ignore */
  }
  return `R-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
}

export function createInitialState(): GameState {
  const now = Date.now();
  return {
    version: 1,
    profile: {
      id: makeResearcherId(),
      name: '',
      createdAt: now,
      lastSeenAt: now,
      onboarded: false,
      theme: 'system',
      sound: true,
      reduceMotion: false,
    },
    progress: {
      act: 1,
      introSeen: 0,
      outroSeen: 0,
      flags: {},
      evidence: [],
      logs: [],
      hypotheses: [],
      endings: [],
      ending: null,
      xp: 0,
      xpAwards: [],
      labsVisited: [],
      customExperiments: [],
      favoriteIds: [],
    },
    counters: { experiments: 0, hypotheses: 0, creations: 0, sharedRuns: 0 },
  };
}

const LAB_IDS: LabId[] = ['math', 'data', 'network', 'cognition', 'reality', 'workshop'];
const ENDING_IDS: EndingId[] = ['coquestion', 'blank', 'archive'];
const THEMES: ThemeSetting[] = ['system', 'light', 'dark'];

function cleanStr(v: unknown, max: number, fallback = ''): string {
  if (typeof v !== 'string') return fallback;
  return v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').slice(0, max);
}

function cleanBool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

function cleanNumber(v: unknown, fallback: number, min = -Infinity, max = Infinity): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.min(max, Math.max(min, v));
}

function normalizeLog(raw: unknown): ExperimentLog | null {
  if (!isRecord(raw)) return null;
  if (!LAB_IDS.includes(raw.lab as LabId)) return null;
  const title = cleanStr(raw.title, 80).trim();
  if (!title) return null;
  const params: Record<string, string | number | boolean> = {};
  if (isRecord(raw.params)) {
    Object.entries(raw.params)
      .slice(0, 20)
      .forEach(([k, v]) => {
        if (typeof v === 'string') params[cleanStr(k, 30)] = cleanStr(v, 80);
        else if (typeof v === 'number' && Number.isFinite(v)) params[cleanStr(k, 30)] = v;
        else if (typeof v === 'boolean') params[cleanStr(k, 30)] = v;
      });
  }
  return {
    id: cleanStr(raw.id, 48) || `log_${Math.random().toString(36).slice(2)}`,
    ts: cleanNumber(raw.ts, Date.now(), 0, 8.64e15),
    lab: raw.lab as LabId,
    title,
    summary: cleanStr(raw.summary, 500),
    params: Object.keys(params).length ? params : undefined,
    result: cleanStr(raw.result, 500) || undefined,
    hypothesisId: cleanStr(raw.hypothesisId, 48) || undefined,
  };
}

function normalizeHypothesis(raw: unknown): Hypothesis | null {
  if (!isRecord(raw)) return null;
  if (!LAB_IDS.includes(raw.lab as LabId)) return null;
  const question = cleanStr(raw.question, 240).trim();
  if (!question) return null;
  const status = ['open', 'supported', 'refuted', 'inconclusive'].includes(raw.status as string)
    ? (raw.status as Hypothesis['status'])
    : 'open';
  return {
    id: cleanStr(raw.id, 48) || `hyp_${Math.random().toString(36).slice(2)}`,
    createdAt: cleanNumber(raw.createdAt, Date.now(), 0, 8.64e15),
    updatedAt: cleanNumber(raw.updatedAt, Date.now(), 0, 8.64e15),
    lab: raw.lab as LabId,
    question,
    prediction: cleanStr(raw.prediction, 300),
    status,
    note: cleanStr(raw.note, 600),
    logId: cleanStr(raw.logId, 48) || undefined,
  };
}

function normalizeCustom(raw: unknown): CustomExperiment | null {
  if (!isRecord(raw)) return null;
  const result = validateExperiment(raw, { requireOutput: false });
  if (!result.value || result.issues.length > 0) return null;
  const base = publicExperiment(result.value as unknown as Record<string, unknown>);
  const meta: CustomExperiment = { ...base };
  if (typeof raw.remoteId === 'string' && /^[A-Za-z0-9_-]{4,40}$/.test(raw.remoteId)) meta.remoteId = raw.remoteId;
  if (typeof raw.editToken === 'string') meta.editToken = raw.editToken.slice(0, 128);
  if (typeof raw.shareUrl === 'string' && raw.shareUrl.length < 4000) meta.shareUrl = raw.shareUrl;
  meta.published = cleanBool(raw.published, Boolean(meta.remoteId));
  meta.updatedAt = cleanStr(raw.updatedAt, 40) || new Date().toISOString();
  meta.createdAt = cleanStr(raw.createdAt, 40) || meta.updatedAt;
  return meta;
}

/** Normalize unknown save data into a safe GameState. Unknown fields are dropped. */
export function normalizeState(raw: unknown): GameState | null {
  if (!isRecord(raw)) return null;
  if (raw.version !== 1) return null;
  const base = createInitialState();
  const rp = isRecord(raw.profile) ? raw.profile : {};
  const rpr = isRecord(raw.progress) ? raw.progress : {};
  const rc = isRecord(raw.counters) ? raw.counters : {};

  const flags: Record<string, FlagValue> = {};
  if (isRecord(rpr.flags)) {
    Object.entries(rpr.flags)
      .slice(0, 600)
      .forEach(([k, v]) => {
        const key = cleanStr(k, 60);
        if (!key) return;
        if (typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))) flags[key] = v;
        else if (typeof v === 'string') flags[key] = cleanStr(v, 120);
      });
  }
  const evidence = Array.isArray(rpr.evidence)
    ? Array.from(new Set(rpr.evidence.filter((x): x is string => typeof x === 'string' && x in EVIDENCE_BY_ID)))
    : [];
  const logs = Array.isArray(rpr.logs)
    ? rpr.logs
        .slice(0, MAX_LOGS)
        .map(normalizeLog)
        .filter((x): x is ExperimentLog => x !== null)
    : [];
  const hypotheses = Array.isArray(rpr.hypotheses)
    ? rpr.hypotheses
        .slice(0, MAX_HYPOTHESES)
        .map(normalizeHypothesis)
        .filter((x): x is Hypothesis => x !== null)
    : [];
  const endings = Array.isArray(rpr.endings)
    ? Array.from(new Set(rpr.endings.filter((x): x is EndingId => ENDING_IDS.includes(x as EndingId))))
    : [];
  const ending = ENDING_IDS.includes(rpr.ending as EndingId) ? (rpr.ending as EndingId) : null;
  if (ending && !endings.includes(ending)) endings.push(ending);
  const labsVisited = Array.isArray(rpr.labsVisited)
    ? Array.from(new Set(rpr.labsVisited.filter((x): x is LabId => LAB_IDS.includes(x as LabId))))
    : [];
  const customExperiments = Array.isArray(rpr.customExperiments)
    ? rpr.customExperiments
        .slice(0, MAX_CUSTOM)
        .map(normalizeCustom)
        .filter((x): x is CustomExperiment => x !== null)
    : [];
  const favoriteIds = Array.isArray(rpr.favoriteIds)
    ? Array.from(new Set(rpr.favoriteIds.filter((x): x is string => typeof x === 'string' && x.length < 80))).slice(0, 120)
    : [];
  const xpAwards = Array.isArray(rpr.xpAwards)
    ? Array.from(new Set(rpr.xpAwards.filter((x): x is string => typeof x === 'string' && x.length < 80))).slice(0, 1500)
    : [];

  const act = Math.round(cleanNumber(rpr.act, 1, 1, STORY_ACTS.length));
  const introSeen = Math.round(cleanNumber(rpr.introSeen, 0, 0, STORY_ACTS.length));
  const outroSeen = Math.round(cleanNumber(rpr.outroSeen, 0, 0, STORY_ACTS.length));

  return {
    version: 1,
    profile: {
      id: /^R-[A-Za-z0-9-]{4,30}$/.test(String(rp.id ?? '')) ? String(rp.id) : base.profile.id,
      name: cleanStr(rp.name, 16).trim(),
      createdAt: cleanNumber(rp.createdAt, Date.now(), 0, 8.64e15),
      lastSeenAt: cleanNumber(rp.lastSeenAt, Date.now(), 0, 8.64e15),
      onboarded: cleanBool(rp.onboarded, false),
      theme: THEMES.includes(rp.theme as ThemeSetting) ? (rp.theme as ThemeSetting) : 'system',
      sound: cleanBool(rp.sound, true),
      reduceMotion: cleanBool(rp.reduceMotion, false),
    },
    progress: {
      act,
      introSeen,
      outroSeen,
      flags,
      evidence,
      logs,
      hypotheses,
      endings,
      ending,
      xp: Math.round(cleanNumber(rpr.xp, 0, 0, 100000)),
      xpAwards,
      labsVisited,
      customExperiments,
      favoriteIds,
    },
    counters: {
      experiments: Math.round(cleanNumber(rc.experiments, logs.length, 0, 1000000)),
      hypotheses: Math.round(cleanNumber(rc.hypotheses, hypotheses.length, 0, 1000000)),
      creations: Math.round(cleanNumber(rc.creations, customExperiments.length, 0, 1000000)),
      sharedRuns: Math.round(cleanNumber(rc.sharedRuns, 0, 0, 1000000)),
    },
  };
}

export interface LoadResult {
  state: GameState;
  source: 'primary' | 'backup' | 'new';
  warning?: string;
}

function readKey(key: string): unknown | null {
  try {
    const text = localStorage.getItem(key);
    if (!text) return null;
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

export function loadState(): LoadResult {
  if (typeof localStorage === 'undefined') return { state: createInitialState(), source: 'new' };
  const primaryRaw = readKey(SAVE_KEY);
  const primary = primaryRaw ? normalizeState(primaryRaw) : null;
  if (primary) return { state: primary, source: 'primary' };
  const backupRaw = readKey(BACKUP_KEY);
  const backup = backupRaw ? normalizeState(backupRaw) : null;
  if (backup) {
    return {
      state: backup,
      source: 'backup',
      warning: primaryRaw ? '主存档损坏，已从备用存档恢复。' : '已从备用存档恢复进度。',
    };
  }
  return {
    state: createInitialState(),
    source: 'new',
    warning: primaryRaw ? '存档格式无法识别，已创建新的研究员档案；旧数据仍保留在浏览器中。' : undefined,
  };
}

export function persistState(state: GameState): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    const serialized = JSON.stringify(state);
    const existing = localStorage.getItem(SAVE_KEY);
    if (existing) {
      try {
        JSON.parse(existing);
        localStorage.setItem(BACKUP_KEY, existing);
      } catch {
        /* never overwrite a good backup with corrupt primary */
      }
    }
    localStorage.setItem(SAVE_KEY, serialized);
    return true;
  } catch {
    return false;
  }
}

export function buildSaveFile(state: GameState): SaveFile {
  return { app: 'idea-lab', kind: 'save', version: 1, exportedAt: new Date().toISOString(), state };
}

export function parseSaveFile(text: string): { ok: boolean; state?: GameState; error?: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: '文件不是有效的 JSON。' };
  }
  if (!isRecord(raw) || raw.app !== 'idea-lab' || raw.kind !== 'save') {
    return { ok: false, error: '这不是《脑洞研究所》的存档文件。' };
  }
  const state = normalizeState(raw.state);
  if (!state) return { ok: false, error: '存档版本或结构不受支持。' };
  return { ok: true, state };
}

export function downloadTextFile(filename: string, text: string, mime = 'application/json'): void {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
