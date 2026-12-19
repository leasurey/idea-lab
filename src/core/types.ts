import type { CustomExperiment } from './creator/types';

export type LabId = 'math' | 'data' | 'network' | 'cognition' | 'reality' | 'workshop';
export type ThemeSetting = 'system' | 'light' | 'dark';
export type EndingId = 'coquestion' | 'blank' | 'archive';
export type HypothesisStatus = 'open' | 'supported' | 'refuted' | 'inconclusive';
export type FlagValue = boolean | number | string;

export interface ExperimentLog {
  id: string;
  ts: number;
  lab: LabId;
  title: string;
  summary: string;
  params?: Record<string, string | number | boolean>;
  result?: string;
  hypothesisId?: string;
}

export interface Hypothesis {
  id: string;
  createdAt: number;
  updatedAt: number;
  lab: LabId;
  question: string;
  prediction: string;
  status: HypothesisStatus;
  note: string;
  logId?: string;
}

export interface GameState {
  version: 1;
  profile: {
    id: string;
    name: string;
    createdAt: number;
    lastSeenAt: number;
    onboarded: boolean;
    theme: ThemeSetting;
    sound: boolean;
    reduceMotion: boolean;
  };
  progress: {
    act: number;
    introSeen: number;
    outroSeen: number;
    flags: Record<string, FlagValue>;
    evidence: string[];
    logs: ExperimentLog[];
    hypotheses: Hypothesis[];
    endings: EndingId[];
    ending: EndingId | null;
    xp: number;
    xpAwards: string[];
    labsVisited: LabId[];
    customExperiments: CustomExperiment[];
    favoriteIds: string[];
  };
  counters: {
    experiments: number;
    hypotheses: number;
    creations: number;
    sharedRuns: number;
  };
}

export interface SaveFile {
  app: 'idea-lab';
  kind: 'save';
  version: 1;
  exportedAt: string;
  state: GameState;
}
