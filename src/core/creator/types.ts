export type ExperimentType = 'dynamic' | 'logic' | 'data';
export type VarKind = 'number' | 'series';
export type VarRole = 'state' | 'input' | 'output';

export interface VariableDef {
  id: string;
  label: string;
  kind: VarKind;
  role: VarRole;
  initial: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
}

export type Comparator = '>' | '>=' | '<' | '<=' | '==' | '!=';

export interface MathBlock {
  id: string;
  type: 'math';
  target: string;
  expression: string;
}

export interface LogicBlock {
  id: string;
  type: 'logic';
  left: string;
  op: Comparator;
  right: string;
  target: string;
  thenExpr: string;
  elseExpr: string;
}

export interface EventBlock {
  id: string;
  type: 'event';
  left: string;
  op: Comparator;
  right: string;
  message: string;
  once: boolean;
}

export interface DataBlock {
  id: string;
  type: 'data';
  target: string;
  op: 'push' | 'accumulate' | 'mean';
  expression: string;
}

export interface OutputBlock {
  id: string;
  type: 'output';
  title: string;
  sources: string[];
  display: 'chart' | 'readout';
}

export type Block = MathBlock | LogicBlock | EventBlock | DataBlock | OutputBlock;

export interface ExperimentDef {
  schema: 'idea-lab-experiment';
  version: 1;
  id: string;
  title: string;
  summary: string;
  instructions: string;
  type: ExperimentType;
  author: string;
  tags: string[];
  variables: VariableDef[];
  blocks: Block[];
  settings: {
    tickMs: number;
    maxTicks: number;
    autoPlay: boolean;
  };
  createdAt?: string;
  updatedAt?: string;
}

export interface CustomExperiment extends ExperimentDef {
  remoteId?: string;
  editToken?: string;
  shareUrl?: string;
  published?: boolean;
  localOnly?: boolean;
}

export interface ValidationIssue {
  path: string;
  message: string;
}

export interface PublicExperimentMeta {
  id: string;
  title: string;
  summary: string;
  author: string;
  type: ExperimentType;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  favorites: number;
  runs: number;
  status: 'visible' | 'hidden' | 'removed';
  source?: 'remote' | 'local' | 'curated';
  definition?: ExperimentDef;
}
