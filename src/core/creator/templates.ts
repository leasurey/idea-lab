import { Block, ExperimentDef, ExperimentType, VariableDef } from './types';
import { makeId } from './engine';

export interface TemplateInfo {
  key: string;
  name: string;
  description: string;
  type: ExperimentType;
  badge: string;
  build: (author?: string) => ExperimentDef;
}

function v(
  id: string,
  label: string,
  role: VariableDef['role'],
  initial: number,
  min: number,
  max: number,
  step = 0.05,
  unit?: string,
): VariableDef {
  return { id, label, kind: 'number', role, initial, min, max, step, unit };
}
function seriesVar(id: string, label: string): VariableDef {
  return { id, label, kind: 'series', role: 'output', initial: 0, min: 0, max: 0, step: 1 };
}

function buildPredatorPrey(author = '研究所策展组'): ExperimentDef {
  const blocks: Block[] = [
    { id: 'b1', type: 'math', target: 'temp', expression: 'rabbits' },
    { id: 'b2', type: 'math', target: 'rabbits', expression: 'rabbits + alpha * rabbits - beta * temp * foxes' },
    { id: 'b3', type: 'math', target: 'foxes', expression: 'foxes + delta * temp * foxes - gamma * foxes' },
    { id: 'b4', type: 'event', left: 'foxes', op: '<', right: '1', message: '狐狸数量跌破 1：捕食者接近消失', once: true },
    { id: 'b5', type: 'event', left: 'rabbits', op: '>', right: '380', message: '兔子数量触及上限：资源饱和', once: true },
    { id: 'b6', type: 'output', title: '种群随时间变化', sources: ['rabbits', 'foxes'], display: 'chart' },
    { id: 'b7', type: 'output', title: '当前读数', sources: ['rabbits', 'foxes'], display: 'readout' },
  ];
  return {
    schema: 'idea-lab-experiment',
    version: 1,
    id: `tpl_predator_${Date.now().toString(36)}`,
    title: '狐狸与兔子：会循环的生态',
    summary: '用两个相互牵制的变量，观察捕食者与猎物如何形成此消彼长的振荡。',
    instructions:
      '运行实验，观察两条曲线。试着在运行中调高「捕食效率 beta」或「狐狸增长率 delta」，看看振荡幅度与周期如何改变。\n\n先读每一步：先保存旧兔子数量到 temp，再更新兔子，最后用旧兔子数量更新狐狸。',
    type: 'dynamic',
    author,
    tags: ['生态', '动力学', '反馈'],
    variables: [
      v('rabbits', '兔子', 'state', 40, 0, 400, 1, '只'),
      v('foxes', '狐狸', 'state', 9, 0, 200, 1, '只'),
      v('temp', '旧兔子数量', 'state', 40, 0, 400, 1, '只'),
      v('alpha', '兔子繁殖率 α', 'input', 0.5, 0.1, 1, 0.01),
      v('beta', '捕食效率 β', 'input', 0.05, 0.01, 0.2, 0.005),
      v('delta', '狐狸增长率 δ', 'input', 0.02, 0.005, 0.08, 0.005),
      v('gamma', '狐狸死亡率 γ', 'input', 0.4, 0.1, 0.8, 0.02),
    ],
    blocks,
    settings: { tickMs: 130, maxTicks: 300, autoPlay: false },
  };
}

function buildThreshold(author = '研究所策展组'): ExperimentDef {
  const blocks: Block[] = [
    { id: 'b1', type: 'logic', left: 'signal', op: '>', right: 'threshold', target: 'energy', thenExpr: 'energy + gain * (signal - threshold)', elseExpr: 'energy * 0.94' },
    { id: 'b2', type: 'event', left: 'energy', op: '>', right: '1.5', message: '储能越过 1.50：触发预警', once: true },
    { id: 'b3', type: 'event', left: 'signal', op: '<', right: 'threshold * 0.5', message: '信号回落到阈值的一半以下', once: false },
    { id: 'b4', type: 'output', title: '信号、阈值与储能', sources: ['signal', 'threshold', 'energy'], display: 'chart' },
    { id: 'b5', type: 'output', title: '实时读数', sources: ['signal', 'threshold', 'energy', 'gain'], display: 'readout' },
  ];
  return {
    schema: 'idea-lab-experiment',
    version: 1,
    id: `tpl_threshold_${Date.now().toString(36)}`,
    title: '阈值反馈器',
    summary: '当输入超过阈值时系统充能，低于阈值时缓慢泄放。拖动输入，寻找触发预警的最小条件。',
    instructions:
      '点击运行后，实时拖动「信号 signal」滑块。观察储能 energy 如何积累和衰减。\n\n猜一猜：把 gain 调低，还能越过 1.50 的预警线吗？',
    type: 'logic',
    author,
    tags: ['逻辑', '阈值', '控制'],
    variables: [
      v('signal', '输入信号', 'input', 0.2, 0, 1, 0.01),
      v('threshold', '触发阈值', 'input', 0.65, 0, 1, 0.05),
      v('gain', '增益', 'input', 1.8, 0.5, 3, 0.1),
      v('energy', '储能', 'state', 0.2, 0, 5, 0.05),
    ],
    blocks,
    settings: { tickMs: 120, maxTicks: 240, autoPlay: false },
  };
}

function buildSignalSmoother(author = '研究所策展组'): ExperimentDef {
  const blocks: Block[] = [
    { id: 'b1', type: 'math', target: 'phase', expression: 'phase + 0.18' },
    { id: 'b2', type: 'math', target: 'sample', expression: 'base + noise * sin(phase * 3)' },
    { id: 'b3', type: 'data', target: 'rawLog', op: 'push', expression: 'sample' },
    { id: 'b4', type: 'logic', left: 'sample', op: '>', right: '0.78', target: 'smooth', thenExpr: 'smooth + (sample - smooth) * 0.3', elseExpr: 'smooth + (sample - smooth) * 0.08' },
    { id: 'b5', type: 'event', left: 'sample', op: '>', right: '0.86', message: '高幅尖峰：原始采样超过 0.86', once: true },
    { id: 'b6', type: 'output', title: '原始采样 vs 自适应平滑', sources: ['sample', 'smooth'], display: 'chart' },
    { id: 'b7', type: 'output', title: '原始信号归档序列', sources: ['rawLog'], display: 'chart' },
    { id: 'b8', type: 'output', title: '最新读数', sources: ['sample', 'smooth'], display: 'readout' },
  ];
  return {
    schema: 'idea-lab-experiment',
    version: 1,
    id: `tpl_smoother_${Date.now().toString(36)}`,
    title: '会挑时机的平滑器',
    summary: '同一组带噪采样，经过“阈值内慢跟随、尖峰时快跟随”的规则后，会得到怎样的输出曲线？',
    instructions:
      '运行后，sample 由基底 base 与噪声幅度 noise 叠加而成，随时间振荡。\n\n观察平滑变量 smooth：当 sample 超过 0.78 时，它加快跟随；否则缓慢靠近。试着把 noise 调到 0 或 0.6，对比曲线。',
    type: 'data',
    author,
    tags: ['数据', '信号', '条件'],
    variables: [
      v('base', '信号基底', 'input', 0.5, 0.1, 0.9, 0.02),
      v('noise', '噪声幅度', 'input', 0.25, 0, 0.6, 0.01),
      v('phase', '相位', 'state', 0, -1000, 1000, 0.1),
      v('sample', '原始采样', 'output', 0, -2, 2, 0.01),
      v('smooth', '平滑输出', 'output', 0.5, -2, 2, 0.01),
      seriesVar('rawLog', '原始信号归档'),
    ],
    blocks,
    settings: { tickMs: 95, maxTicks: 260, autoPlay: false },
  };
}

export const experimentTemplates: TemplateInfo[] = [
  {
    key: 'predator',
    name: '狐狸与兔子',
    description: '双变量反馈、实时参数与事件预警',
    type: 'dynamic',
    badge: '动力学',
    build: buildPredatorPrey,
  },
  {
    key: 'threshold',
    name: '阈值反馈器',
    description: '条件分支、实时输入与累积触发',
    type: 'logic',
    badge: '逻辑规则',
    build: buildThreshold,
  },
  {
    key: 'smoother',
    name: '会挑时机的平滑器',
    description: '数据序列、条件平滑与多图输出',
    type: 'data',
    badge: '数据流',
    build: buildSignalSmoother,
  },
];

export const experimentTypeLabel: Record<ExperimentType, string> = {
  dynamic: '动力学模型',
  logic: '逻辑规则',
  data: '数据流',
};

export function createBlankExperiment(type: ExperimentType, author: string): ExperimentDef {
  const title = type === 'dynamic' ? '我的动力学实验' : type === 'logic' ? '我的逻辑规则' : '我的数据流实验';
  const base: ExperimentDef = {
    schema: 'idea-lab-experiment',
    version: 1,
    id: makeId('exp'),
    title,
    summary: '',
    instructions: '',
    type,
    author,
    tags: [],
    variables:
      type === 'data'
        ? [
            v('x', '状态 x', 'state', 0.35, 0, 1, 0.01),
            v('rate', '速率 rate', 'input', 2.8, 0, 4, 0.04),
            seriesVar('out', '采样序列'),
          ]
        : [v('x', '状态 x', 'state', 0.35, 0, 1, 0.01), v('rate', '速率 rate', 'input', 2.8, 0, 4, 0.04)],
    blocks:
      type === 'data'
        ? [
            { id: makeId('b'), type: 'math', target: 'x', expression: 'rate * x * (1 - x)' },
            { id: makeId('b'), type: 'data', target: 'out', op: 'push', expression: 'x' },
            { id: makeId('b'), type: 'output', title: '采样变化', sources: ['out', 'x'], display: 'chart' },
          ]
        : [
            { id: makeId('b'), type: 'math', target: 'x', expression: 'rate * x * (1 - x)' },
            { id: makeId('b'), type: 'output', title: '状态变化', sources: ['x'], display: 'chart' },
          ],
    settings: { tickMs: 140, maxTicks: 240, autoPlay: false },
  };
  return base;
}

export function createDefaultBlock(type: Block['type'], def: ExperimentDef): Block {
  const numbers = def.variables.filter((v) => v.kind === 'number');
  const series = def.variables.filter((v) => v.kind === 'series');
  const first = numbers[0]?.id ?? 'x';
  const second = numbers[1]?.id ?? first;
  const id = makeId('b');
  switch (type) {
    case 'math':
      return { id, type: 'math', target: first, expression: `${first} + 0.1 * (${second} - ${first})` };
    case 'logic':
      return { id, type: 'logic', left: first, op: '>', right: '0.5', target: first, thenExpr: `${first} * 0.9`, elseExpr: `${first} + 0.05` };
    case 'event':
      return { id, type: 'event', left: first, op: '>', right: '0.8', message: `${first} 超过阈值 0.8`, once: true };
    case 'data':
      return { id, type: 'data', target: series[0]?.id ?? first, op: 'push', expression: first };
    case 'output':
      return { id, type: 'output', title: '实验输出', sources: [first], display: 'chart' };
  }
}

/** Curated public experiments shown in the gallery even without a server. */
export function curatedExperiments(): (ExperimentDef & { favorites: number; runs: number })[] {
  const items: ExperimentDef[] = [
    buildPredatorPrey('策展组 · 顾岚'),
    buildThreshold('策展组 · 林栖'),
    buildSignalSmoother('策展组 · 沈砚'),
  ];
  // Stable IDs make favorites and links persistent across sessions.
  items[0].id = 'curated-predator';
  items[1].id = 'curated-threshold';
  items[2].id = 'curated-smoother';
  items[0].createdAt = '2026-09-02T08:00:00.000Z';
  items[1].createdAt = '2026-09-08T08:00:00.000Z';
  items[2].createdAt = '2026-09-14T08:00:00.000Z';
  return items.map((d, i) => ({ ...d, favorites: [36, 24, 19][i], runs: [182, 121, 96][i] }));
}
