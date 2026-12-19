import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { CustomExperiment } from './creator/types';
import { makeId } from './creator/engine';
import { ACHIEVEMENTS, EVIDENCE_BY_ID, evidenceForFlag, levelInfo, xpForFlag } from './story';
import {
  MAX_CUSTOM,
  MAX_HYPOTHESES,
  MAX_LOGS,
  buildSaveFile,
  createInitialState,
  loadState,
  normalizeState,
  persistState,
} from './storage';
import type {
  EndingId,
  ExperimentLog,
  FlagValue,
  GameState,
  Hypothesis,
  HypothesisStatus,
  LabId,
  SaveFile,
  ThemeSetting,
} from './types';

export type ToastTone = 'info' | 'success' | 'evidence' | 'achievement' | 'warn' | 'error';

export interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface LogInput {
  lab: LabId;
  title: string;
  summary: string;
  params?: Record<string, string | number | boolean>;
  result?: string;
  xpKey?: string;
  xp?: number;
}

interface HypothesisInput {
  lab: LabId;
  question: string;
  prediction: string;
}

interface GameContextValue {
  state: GameState;
  saveStatus: 'saved' | 'saving' | 'error';
  toasts: ToastItem[];
  dismissToast: (id: number) => void;
  toast: (message: string, tone?: ToastTone) => void;
  completeOnboarding: (name: string, theme?: ThemeSetting) => void;
  updateProfile: (patch: Partial<Pick<GameState['profile'], 'name' | 'theme' | 'sound' | 'reduceMotion'>>) => void;
  recordFlag: (key: string, value?: FlagValue) => boolean;
  awardXp: (key: string, amount: number) => void;
  recordExperiment: (input: LogInput) => ExperimentLog;
  markLabVisited: (lab: LabId) => void;
  addHypothesis: (input: HypothesisInput) => string;
  updateHypothesis: (id: string, patch: Partial<Pick<Hypothesis, 'status' | 'note' | 'logId' | 'prediction' | 'question'>>) => void;
  removeHypothesis: (id: string) => void;
  saveCustomExperiment: (def: CustomExperiment, isNew: boolean) => void;
  removeCustomExperiment: (id: string) => void;
  toggleFavorite: (id: string) => void;
  markIntroSeen: (act: number) => void;
  advanceAct: () => number;
  chooseEnding: (id: EndingId) => void;
  clearEndingChoice: () => void;
  importSaveState: (raw: unknown) => { ok: boolean; error?: string };
  resetProgress: () => void;
  buildExport: () => SaveFile;
}

const GameContext = createContext<GameContextValue | null>(null);

function clone<T>(value: T): T {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value)) as T;
}

function trimText(v: unknown, max: number): string {
  return typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max) : '';
}

function awardXpInternal(next: GameState, key: string, amount: number): boolean {
  if (!key || amount <= 0) return false;
  const awardKey = `xp:${key}`;
  if (next.progress.xpAwards.includes(awardKey)) return false;
  next.progress.xpAwards.push(awardKey);
  if (next.progress.xpAwards.length > 1400) next.progress.xpAwards.splice(0, next.progress.xpAwards.length - 1400);
  next.progress.xp = Math.min(100000, next.progress.xp + Math.round(amount));
  return true;
}

/**
 * Set a flag once, award XP (deduplicated), add linked evidence entries and auto-derived flags.
 * Returns titles of newly added evidence entries.
 */
function addFlagInternal(next: GameState, key: string, value: FlagValue): string[] {
  if (next.progress.flags[key] === value) return [];
  next.progress.flags[key] = value;
  awardXpInternal(next, `flag:${key}`, xpForFlag(key));
  const addedTitles: string[] = [];
  for (const entry of evidenceForFlag(key)) {
    if (!next.progress.evidence.includes(entry.id)) {
      next.progress.evidence.push(entry.id);
      addedTitles.push(entry.title);
    }
  }
  const has = (k: string) => Boolean(next.progress.flags[k]);
  if (key.startsWith('reality.clue.') && has('reality.clue.1') && has('reality.clue.2') && has('reality.clue.3')) {
    if (!has('reality.all_clues')) {
      next.progress.flags['reality.all_clues'] = true;
      awardXpInternal(next, 'flag:reality.all_clues', xpForFlag('reality.all_clues'));
      for (const entry of evidenceForFlag('reality.all_clues')) {
        if (!next.progress.evidence.includes(entry.id)) {
          next.progress.evidence.push(entry.id);
          addedTitles.push(entry.title);
        }
      }
    }
  }
  if (key.startsWith('cognition.case.')) {
    const all = [1, 2, 3, 4].every((i) => has(`cognition.case.${i}`));
    if (all && !has('cognition.all')) {
      next.progress.flags['cognition.all'] = true;
      awardXpInternal(next, 'flag:cognition.all', xpForFlag('cognition.all'));
      for (const entry of evidenceForFlag('cognition.all')) {
        if (!next.progress.evidence.includes(entry.id)) {
          next.progress.evidence.push(entry.id);
          addedTitles.push(entry.title);
        }
      }
    }
  }
  return addedTitles;
}

export function GameProvider({ children }: { children: ReactNode }) {
  const loadedRef = useRef<ReturnType<typeof loadState> | null>(null);
  if (!loadedRef.current) loadedRef.current = loadState();
  const [state, setState] = useState<GameState>(loadedRef.current.state);
  const stateRef = useRef<GameState>(state);
  stateRef.current = state;
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastSeq = useRef(0);
  const timers = useRef<number[]>([]);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const saveTimer = useRef<number | null>(null);
  const initialWarningRef = useRef(loadedRef.current.warning);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (message: string, tone: ToastTone = 'info') => {
      const id = ++toastSeq.current;
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
      const timer = window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4400);
      timers.current.push(timer);
    },
    [],
  );

  useEffect(() => {
    if (initialWarningRef.current) {
      const warning = initialWarningRef.current;
      initialWarningRef.current = undefined;
      toast(warning, 'warn');
    }
    const cleanupTimers = timers.current;
    return () => {
      cleanupTimers.forEach((t) => window.clearTimeout(t));
    };
  }, [toast]);

  /** Commit a new state and emit toasts for level-ups / achievements gained. */
  const commit = useCallback(
    (next: GameState, extraToasts: { message: string; tone: ToastTone }[] = [], announce = true) => {
      const prev = stateRef.current;
      if (announce) {
        const beforeLevel = levelInfo(prev.progress.xp).level;
        const afterInfo = levelInfo(next.progress.xp);
        if (afterInfo.level > beforeLevel) {
          toast(`研究等级提升 · Lv.${afterInfo.level} ${afterInfo.title}`, 'success');
        }
        const newly = ACHIEVEMENTS.filter((a) => !a.check(prev) && a.check(next));
        newly.forEach((a) => toast(`成就解锁：${a.title}`, 'achievement'));
        extraToasts.forEach((t) => toast(t.message, t.tone));
      }
      stateRef.current = next;
      setState(next);
    },
    [toast],
  );

  // Debounced autosave to localStorage with rolling backup.
  useEffect(() => {
    setSaveStatus('saving');
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      const snapshot = stateRef.current;
      snapshot.profile.lastSeenAt = Date.now();
      const ok = persistState(snapshot);
      setSaveStatus(ok ? 'saved' : 'error');
    }, 320);
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, [state]);

  // Flush immediately when the page is hidden or closed.
  useEffect(() => {
    const flush = () => {
      const snapshot = stateRef.current;
      snapshot.profile.lastSeenAt = Date.now();
      persistState(snapshot);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const completeOnboarding = useCallback(
    (rawName: string, theme?: ThemeSetting) => {
      const next = clone(stateRef.current);
      const name = trimText(rawName, 16) || `研究员-${next.profile.id.slice(-4)}`;
      next.profile.name = name;
      next.profile.onboarded = true;
      if (theme) next.profile.theme = theme;
      commit(next);
    },
    [commit],
  );

  const updateProfile = useCallback(
    (patch: Partial<Pick<GameState['profile'], 'name' | 'theme' | 'sound' | 'reduceMotion'>>) => {
      const next = clone(stateRef.current);
      if (patch.name !== undefined) next.profile.name = trimText(patch.name, 16) || next.profile.name || '匿名研究员';
      if (patch.theme !== undefined) next.profile.theme = patch.theme;
      if (patch.sound !== undefined) next.profile.sound = patch.sound;
      if (patch.reduceMotion !== undefined) next.profile.reduceMotion = patch.reduceMotion;
      commit(next, [], false);
    },
    [commit],
  );

  const recordFlag = useCallback(
    (key: string, value: FlagValue = true): boolean => {
      const prev = stateRef.current;
      if (prev.progress.flags[key] === value) return false;
      const next = clone(prev);
      const titles = addFlagInternal(next, key, value);
      const extra: { message: string; tone: ToastTone }[] = [];
      if (titles.length) extra.push({ message: `新档案已归档：${titles.slice(0, 2).join('、')}${titles.length > 2 ? ' 等' : ''}`, tone: 'evidence' });
      commit(next, extra);
      return true;
    },
    [commit],
  );

  const awardXp = useCallback(
    (key: string, amount: number) => {
      const next = clone(stateRef.current);
      const gained = awardXpInternal(next, key, amount);
      if (gained) commit(next);
    },
    [commit],
  );

  const recordExperiment = useCallback(
    (input: LogInput): ExperimentLog => {
      const next = clone(stateRef.current);
      const params: Record<string, string | number | boolean> = {};
      if (input.params) {
        Object.entries(input.params)
          .slice(0, 20)
          .forEach(([k, v]) => {
            if (typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))) params[trimText(k, 30)] = v;
            else if (typeof v === 'string') params[trimText(k, 30)] = trimText(v, 80);
          });
      }
      const log: ExperimentLog = {
        id: makeId('log'),
        ts: Date.now(),
        lab: input.lab,
        title: trimText(input.title, 80) || '未命名实验',
        summary: trimText(input.summary, 500),
        params: Object.keys(params).length ? params : undefined,
        result: trimText(input.result, 500) || undefined,
      };
      next.progress.logs.unshift(log);
      if (next.progress.logs.length > MAX_LOGS) next.progress.logs.length = MAX_LOGS;
      next.counters.experiments += 1;
      awardXpInternal(next, input.xpKey ?? `run:${input.lab}:${log.title}`, input.xp ?? 8);
      commit(next);
      return log;
    },
    [commit],
  );

  const markLabVisited = useCallback(
    (lab: LabId) => {
      const prev = stateRef.current;
      if (prev.progress.labsVisited.includes(lab)) return;
      const next = clone(prev);
      next.progress.labsVisited.push(lab);
      commit(next);
    },
    [commit],
  );

  const addHypothesis = useCallback(
    (input: HypothesisInput): string => {
      const next = clone(stateRef.current);
      const now = Date.now();
      const hyp: Hypothesis = {
        id: makeId('hyp'),
        createdAt: now,
        updatedAt: now,
        lab: input.lab,
        question: trimText(input.question, 240),
        prediction: trimText(input.prediction, 300),
        status: 'open',
        note: '',
      };
      next.progress.hypotheses.unshift(hyp);
      if (next.progress.hypotheses.length > MAX_HYPOTHESES) next.progress.hypotheses.length = MAX_HYPOTHESES;
      next.counters.hypotheses += 1;
      awardXpInternal(next, 'hypothesis:first', 10);
      commit(next);
      return hyp.id;
    },
    [commit],
  );

  const updateHypothesis = useCallback(
    (id: string, patch: Partial<Pick<Hypothesis, 'status' | 'note' | 'logId' | 'prediction' | 'question'>>) => {
      const next = clone(stateRef.current);
      const hyp = next.progress.hypotheses.find((h) => h.id === id);
      if (!hyp) return;
      const previousStatus = hyp.status;
      if (patch.status) hyp.status = patch.status as HypothesisStatus;
      if (patch.note !== undefined) hyp.note = trimText(patch.note, 600);
      if (patch.logId !== undefined) hyp.logId = patch.logId || undefined;
      if (patch.prediction !== undefined) hyp.prediction = trimText(patch.prediction, 300);
      if (patch.question !== undefined) hyp.question = trimText(patch.question, 240);
      hyp.updatedAt = Date.now();
      if (previousStatus === 'open' && hyp.status !== 'open') {
        awardXpInternal(next, 'hypothesis:verify', 15);
      }
      commit(next);
    },
    [commit],
  );

  const removeHypothesis = useCallback(
    (id: string) => {
      const next = clone(stateRef.current);
      next.progress.hypotheses = next.progress.hypotheses.filter((h) => h.id !== id);
      commit(next, [], false);
    },
    [commit],
  );

  const saveCustomExperiment = useCallback(
    (def: CustomExperiment, isNew: boolean) => {
      const next = clone(stateRef.current);
      const idx = next.progress.customExperiments.findIndex((e) => e.id === def.id);
      if (idx >= 0) next.progress.customExperiments[idx] = def;
      else {
        next.progress.customExperiments.unshift(def);
        if (next.progress.customExperiments.length > MAX_CUSTOM) next.progress.customExperiments.length = MAX_CUSTOM;
      }
      if (isNew) {
        next.counters.creations += 1;
        awardXpInternal(next, 'workshop:first-save', 20);
      } else {
        awardXpInternal(next, 'workshop:first-update', 5);
      }
      commit(next);
    },
    [commit],
  );

  const removeCustomExperiment = useCallback(
    (id: string) => {
      const next = clone(stateRef.current);
      next.progress.customExperiments = next.progress.customExperiments.filter((e) => e.id !== id);
      commit(next, [], false);
    },
    [commit],
  );

  const toggleFavorite = useCallback(
    (id: string) => {
      const next = clone(stateRef.current);
      const idx = next.progress.favoriteIds.indexOf(id);
      if (idx >= 0) next.progress.favoriteIds.splice(idx, 1);
      else next.progress.favoriteIds.push(id);
      commit(next, [], false);
    },
    [commit],
  );

  const markIntroSeen = useCallback(
    (act: number) => {
      const prev = stateRef.current;
      if (prev.progress.introSeen >= act) return;
      const next = clone(prev);
      next.progress.introSeen = Math.max(next.progress.introSeen, act);
      commit(next, [], false);
    },
    [commit],
  );

  const advanceAct = useCallback((): number => {
    const prev = stateRef.current;
    const act = prev.progress.act;
    if (act >= 5) return act;
    const next = clone(prev);
    next.progress.outroSeen = Math.max(next.progress.outroSeen, act);
    next.progress.act = Math.min(5, act + 1);
    const titles = addFlagInternal(next, `story.act.${next.progress.act}`, true);
    const extra: { message: string; tone: ToastTone }[] = [];
    if (titles.length) extra.push({ message: `新档案已归档：${titles.join('、')}`, tone: 'evidence' });
    commit(next, extra);
    return next.progress.act;
  }, [commit]);

  const chooseEnding = useCallback(
    (id: EndingId) => {
      const prev = stateRef.current;
      const next = clone(prev);
      next.progress.ending = id;
      if (!next.progress.endings.includes(id)) next.progress.endings.push(id);
      const titles = addFlagInternal(next, `ending.${id}`, true);
      const extra: { message: string; tone: ToastTone }[] = [];
      if (titles.length) extra.push({ message: `结局档案已归档：${titles.join('、')}`, tone: 'evidence' });
      commit(next, extra);
    },
    [commit],
  );

  const clearEndingChoice = useCallback(() => {
    const next = clone(stateRef.current);
    next.progress.ending = null;
    commit(next, [], false);
  }, [commit]);

  const importSaveState = useCallback(
    (raw: unknown): { ok: boolean; error?: string } => {
      const normalized = normalizeState(raw);
      if (!normalized) return { ok: false, error: '存档版本或结构不受支持。' };
      commit(normalized, [], false);
      toast('存档已导入，进度已恢复。', 'success');
      return { ok: true };
    },
    [commit, toast],
  );

  const resetProgress = useCallback(() => {
    const prev = stateRef.current;
    const fresh = createInitialState();
    fresh.profile.id = prev.profile.id;
    fresh.profile.name = prev.profile.name;
    fresh.profile.createdAt = prev.profile.createdAt;
    fresh.profile.theme = prev.profile.theme;
    fresh.profile.sound = prev.profile.sound;
    fresh.profile.reduceMotion = prev.profile.reduceMotion;
    fresh.profile.onboarded = true;
    commit(fresh, [{ message: '研究进度已重置，实验室继续开放。', tone: 'info' }], false);
  }, [commit]);

  const buildExport = useCallback(() => buildSaveFile(stateRef.current), []);

  const value = useMemo<GameContextValue>(
    () => ({
      state,
      saveStatus,
      toasts,
      dismissToast,
      toast,
      completeOnboarding,
      updateProfile,
      recordFlag,
      awardXp,
      recordExperiment,
      markLabVisited,
      addHypothesis,
      updateHypothesis,
      removeHypothesis,
      saveCustomExperiment,
      removeCustomExperiment,
      toggleFavorite,
      markIntroSeen,
      advanceAct,
      chooseEnding,
      clearEndingChoice,
      importSaveState,
      resetProgress,
      buildExport,
    }),
    [
      state,
      saveStatus,
      toasts,
      dismissToast,
      toast,
      completeOnboarding,
      updateProfile,
      recordFlag,
      awardXp,
      recordExperiment,
      markLabVisited,
      addHypothesis,
      updateHypothesis,
      removeHypothesis,
      saveCustomExperiment,
      removeCustomExperiment,
      toggleFavorite,
      markIntroSeen,
      advanceAct,
      chooseEnding,
      clearEndingChoice,
      importSaveState,
      resetProgress,
      buildExport,
    ],
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used within GameProvider');
  return ctx;
}

export function evidenceEntriesForState(state: GameState) {
  return state.progress.evidence
    .map((id) => EVIDENCE_BY_ID[id])
    .filter(Boolean)
    .sort((a, b) => a.act - b.act);
}
