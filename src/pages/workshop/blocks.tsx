import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from 'lucide-react';
import { Badge, Toggle } from '../../components/ui';
import { useGame } from '../../core/store';
import { EXPERIMENT_LIMITS, makeId } from '../../core/creator/engine';
import type { Block, Comparator, ExperimentDef, OutputBlock, VariableDef } from '../../core/creator/types';

const NUMERIC_ROLES: { value: VariableDef['role']; label: string }[] = [
  { value: 'state', label: '状态变量' },
  { value: 'input', label: '实时输入' },
  { value: 'output', label: '输出 / 辅助' },
];

const COMPARATORS: { value: Comparator; label: string }[] = [
  { value: '>', label: '> 大于' },
  { value: '>=', label: '≥ 大于等于' },
  { value: '<', label: '< 小于' },
  { value: '<=', label: '≤ 小于等于' },
  { value: '==', label: '= 等于' },
  { value: '!=', label: '≠ 不等于' },
];

export const BLOCK_TYPE_LABEL: Record<Block['type'], string> = {
  math: '数学运算',
  logic: '逻辑条件',
  event: '事件',
  data: '数据模块',
  output: '输出',
};

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function replaceIdentifier(expr: string, oldId: string, newId: string): string {
  const re = new RegExp(`(^|[^A-Za-z0-9_])${escapeRegExp(oldId)}(?![A-Za-z0-9_])`, 'g');
  return expr.replace(re, `$1${newId}`);
}

export function renameVariable(def: ExperimentDef, oldId: string, newId: string): ExperimentDef {
  return {
    ...def,
    variables: def.variables.map((v) => (v.id === oldId ? { ...v, id: newId } : v)),
    blocks: def.blocks.map((b) => {
      if (b.type === 'math') {
        return { ...b, target: b.target === oldId ? newId : b.target, expression: replaceIdentifier(b.expression, oldId, newId) };
      }
      if (b.type === 'logic') {
        return {
          ...b,
          left: replaceIdentifier(b.left, oldId, newId),
          right: replaceIdentifier(b.right, oldId, newId),
          target: b.target === oldId ? newId : b.target,
          thenExpr: replaceIdentifier(b.thenExpr, oldId, newId),
          elseExpr: replaceIdentifier(b.elseExpr, oldId, newId),
        };
      }
      if (b.type === 'event') {
        return { ...b, left: replaceIdentifier(b.left, oldId, newId), right: replaceIdentifier(b.right, oldId, newId) };
      }
      if (b.type === 'data') {
        return { ...b, target: b.target === oldId ? newId : b.target, expression: replaceIdentifier(b.expression, oldId, newId) };
      }
      return { ...b, sources: b.sources.map((s) => (s === oldId ? newId : s)) };
    }),
  };
}

function nextVariableId(def: ExperimentDef): string {
  for (let i = 1; i < 100; i++) {
    const id = `v${i}`;
    if (!def.variables.some((v) => v.id === id)) return id;
  }
  return `v${Date.now().toString(36).slice(-4)}`;
}

function VariableRow({ variable, def, onChange }: { variable: VariableDef; def: ExperimentDef; onChange: (def: ExperimentDef) => void }) {
  const { toast } = useGame();
  const [idDraft, setIdDraft] = useState(variable.id);
  useEffect(() => setIdDraft(variable.id), [variable.id]);

  const patch = (p: Partial<VariableDef>) => onChange({ ...def, variables: def.variables.map((v) => (v.id === variable.id ? { ...v, ...p } : v)) });

  const commitId = () => {
    const next = idDraft.trim();
    if (next === variable.id) return;
    if (!/^[A-Za-z_][A-Za-z0-9_]{0,15}$/.test(next)) {
      toast('变量标识符须以字母或下划线开头，仅含字母、数字、下划线，最长 16 字符。', 'warn');
      setIdDraft(variable.id);
      return;
    }
    if (def.variables.some((v) => v.id !== variable.id && v.id === next)) {
      toast(`标识符「${next}」已被其他变量占用。`, 'warn');
      setIdDraft(variable.id);
      return;
    }
    onChange(renameVariable(def, variable.id, next));
    toast(`标识符已改为 ${next}，模块中的引用同步更新。`, 'info');
  };

  const setKind = (kind: VariableDef['kind']) => {
    if (kind === variable.kind) return;
    if (kind === 'series') {
      patch({ kind: 'series', role: 'output', initial: 0, min: 0, max: 0, step: 1, unit: undefined });
    } else {
      patch({ kind: 'number', role: 'state', initial: 0, min: 0, max: 10, step: 0.1 });
    }
  };

  const num = (key: 'initial' | 'min' | 'max' | 'step', raw: string) => {
    const value = Number(raw);
    if (!Number.isFinite(value)) return;
    patch({ [key]: Math.max(-1e6, Math.min(1e6, value)) } as Partial<VariableDef>);
  };

  return (
    <div className={`var-row ${variable.kind === 'series' ? 'series-row' : ''}`} data-testid={`var-row-${variable.id}`}>
      <div className="var-main">
        <label className="field mini">
          <span>标识符</span>
          <input
            className="input input-mono input-sm"
            value={idDraft}
            onChange={(e) => setIdDraft(e.target.value)}
            onBlur={commitId}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
            }}
            spellCheck={false}
            maxLength={16}
            aria-label="变量标识符"
          />
        </label>
        <label className="field mini grow">
          <span>显示名</span>
          <input className="input input-sm" value={variable.label} onChange={(e) => patch({ label: e.target.value.slice(0, 20) })} maxLength={20} aria-label="变量显示名" />
        </label>
        <label className="field mini">
          <span>数据类型</span>
          <select className="input select input-sm" value={variable.kind} onChange={(e) => setKind(e.target.value as VariableDef['kind'])} aria-label="变量类型">
            <option value="number">数值</option>
            <option value="series">数据序列</option>
          </select>
        </label>
        <label className="field mini">
          <span>角色</span>
          <select
            className="input select input-sm"
            value={variable.role}
            onChange={(e) => patch({ role: e.target.value as VariableDef['role'] })}
            disabled={variable.kind === 'series'}
            aria-label="变量角色"
          >
            {variable.kind === 'series' ? (
              <option value="output">序列存储</option>
            ) : (
              NUMERIC_ROLES.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))
            )}
          </select>
        </label>
        <label className="field mini unit-field">
          <span>单位</span>
          <input className="input input-sm" value={variable.unit ?? ''} onChange={(e) => patch({ unit: e.target.value.slice(0, 8) || undefined })} maxLength={8} placeholder="可空" aria-label="单位" />
        </label>
        <button
          type="button"
          className="mini-icon-btn danger-text var-delete"
          onClick={() => {
            onChange({
              ...def,
              variables: def.variables.filter((v) => v.id !== variable.id),
              blocks: def.blocks.map((b) => (b.type === 'output' ? { ...b, sources: b.sources.filter((s) => s !== variable.id) } : b)),
            });
          }}
          aria-label={`删除变量 ${variable.id}`}
          title="删除变量"
        >
          <Trash2 size={15} />
        </button>
      </div>
      {variable.kind === 'number' && (
        <div className="var-numbers">
          <label className="field mini">
            <span>初始值</span>
            <input className="input input-mono input-sm" type="number" value={variable.initial} onChange={(e) => num('initial', e.target.value)} aria-label="初始值" />
          </label>
          <label className="field mini">
            <span>最小值</span>
            <input className="input input-mono input-sm" type="number" value={variable.min} onChange={(e) => num('min', e.target.value)} aria-label="最小值" />
          </label>
          <label className="field mini">
            <span>最大值</span>
            <input className="input input-mono input-sm" type="number" value={variable.max} onChange={(e) => num('max', e.target.value)} aria-label="最大值" />
          </label>
          <label className="field mini">
            <span>步长</span>
            <input className="input input-mono input-sm" type="number" value={variable.step} onChange={(e) => num('step', e.target.value)} aria-label="步长" />
          </label>
          <span className="var-role-hint">
            {variable.role === 'input' ? '运行时会显示为可拖动滑块' : variable.role === 'output' ? '通常用于输出或中间量' : '参与每一步的状态更新'}
          </span>
        </div>
      )}
      {variable.kind === 'series' && (
        <div className="var-role-hint series-hint">数据序列用于保存历史样本，只能作为「数据模块」的目标或「输出模块」的来源。</div>
      )}
    </div>
  );
}

export function VariableList({ def, onChange }: { def: ExperimentDef; onChange: (def: ExperimentDef) => void }) {
  const { toast } = useGame();
  const addVariable = () => {
    if (def.variables.length >= EXPERIMENT_LIMITS.maxVariables) {
      toast(`变量最多 ${EXPERIMENT_LIMITS.maxVariables} 个。`, 'warn');
      return;
    }
    const id = nextVariableId(def);
    const n = def.variables.length + 1;
    const v: VariableDef = {
      id,
      label: `变量 ${n}`,
      kind: 'number',
      role: 'state',
      initial: 0,
      min: 0,
      max: 10,
      step: 0.1,
    };
    onChange({ ...def, variables: [...def.variables, v] });
  };
  return (
    <div className="var-list">
      {def.variables.map((v) => (
        <VariableRow key={v.id} variable={v} def={def} onChange={onChange} />
      ))}
      {def.variables.length === 0 && <p className="hex-placeholder">还没有变量。先添加一个状态变量或实时输入。</p>}
      <button type="button" className="btn btn-ghost btn-sm add-var-btn" onClick={addVariable} disabled={def.variables.length >= EXPERIMENT_LIMITS.maxVariables} data-testid="add-variable">
        <Plus size={15} /> 添加变量（{def.variables.length}/{EXPERIMENT_LIMITS.maxVariables}）
      </button>
    </div>
  );
}

/* --------------------------------- Block editor --------------------------------- */

interface BlockEditorProps {
  block: Block;
  index: number;
  total: number;
  def: ExperimentDef;
  onChange: (block: Block) => void;
  onMove: (dir: -1 | 1) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}

function blockSummary(b: Block): string {
  switch (b.type) {
    case 'math':
      return `${b.target || '?'} ← ${b.expression || '表达式'}`;
    case 'logic':
      return `若 ${b.left || '?'} ${b.op} ${b.right || '?'}，更新 ${b.target || '?'}`;
    case 'event':
      return `${b.left || '?'} ${b.op} ${b.right || '?'} → 触发事件`;
    case 'data':
      return `${b.target || '?'} · ${{ push: '追加', accumulate: '累加', mean: '滑动均值' }[b.op]}(${b.expression || '表达式'})`;
    case 'output':
      return `${b.title || '输出'} · ${b.display === 'readout' ? '数字读数' : '曲线'} · ${b.sources.length} 个来源`;
  }
}

function ExprInput({
  value,
  onChange,
  placeholder,
  testId,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  testId?: string;
}) {
  return (
    <input
      className="input input-mono input-sm"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      spellCheck={false}
      autoCapitalize="off"
      maxLength={EXPERIMENT_LIMITS.maxExprLength}
      data-testid={testId}
    />
  );
}

export function BlockEditor({ block, index, total, def, onChange, onMove, onDuplicate, onRemove }: BlockEditorProps) {
  const numeric = def.variables.filter((v) => v.kind === 'number');
  const series = def.variables.filter((v) => v.kind === 'series');

  return (
    <article className={`block-card block-${block.type}`} data-testid={`block-${index}`}>
      <div className="block-head">
        <span className="block-index">{index + 1}</span>
        <div className="block-title">
          <Badge tone={block.type === 'output' ? 'accent' : block.type === 'logic' ? 'violet' : block.type === 'event' ? 'amber' : block.type === 'data' ? 'success' : 'default'}>
            {BLOCK_TYPE_LABEL[block.type]}
          </Badge>
          <b>{blockSummary(block)}</b>
        </div>
        <div className="block-actions">
          <button type="button" className="mini-icon-btn" onClick={() => onMove(-1)} disabled={index === 0} aria-label="上移模块"><ArrowUp size={14} /></button>
          <button type="button" className="mini-icon-btn" onClick={() => onMove(1)} disabled={index === total - 1} aria-label="下移模块"><ArrowDown size={14} /></button>
          <button type="button" className="mini-icon-btn" onClick={onDuplicate} aria-label="复制模块" title="复制模块"><Copy size={14} /></button>
          <button type="button" className="mini-icon-btn danger-text" onClick={onRemove} aria-label="删除模块"><Trash2 size={14} /></button>
        </div>
      </div>

      <div className="block-body">
        {block.type === 'math' && (
          <>
            <div className="block-grid target-grid">
              <label className="field mini">
                <span>赋值给</span>
                <select className="input select input-sm" value={block.target} onChange={(e) => onChange({ ...block, target: e.target.value })} data-testid={`block-${index}-target`}>
                  <option value="">选择数值变量…</option>
                  {numeric.map((v) => <option key={v.id} value={v.id}>{v.label}（{v.id}）</option>)}
                </select>
              </label>
              <label className="field mini grow">
                <span>新值表达式</span>
                <ExprInput value={block.expression} onChange={(expression) => onChange({ ...block, expression })} placeholder="例如 x + rate * x * (1 - x)" testId={`block-${index}-expr`} />
              </label>
            </div>
            <p className="block-hint">每步按顺序执行。表达式引用变量的<b>当前值</b>；赋值后立刻影响后续模块。</p>
          </>
        )}

        {block.type === 'logic' && (
          <>
            <div className="block-grid cond-grid">
              <label className="field mini grow">
                <span>左侧表达式</span>
                <ExprInput value={block.left} onChange={(left) => onChange({ ...block, left })} placeholder="例如 signal" testId={`block-${index}-left`} />
              </label>
              <label className="field mini op-field">
                <span>比较</span>
                <select className="input select input-sm" value={block.op} onChange={(e) => onChange({ ...block, op: e.target.value as Comparator })}>
                  {COMPARATORS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </label>
              <label className="field mini grow">
                <span>右侧表达式</span>
                <ExprInput value={block.right} onChange={(right) => onChange({ ...block, right })} placeholder="例如 threshold" testId={`block-${index}-right`} />
              </label>
            </div>
            <label className="field mini">
              <span>满足条件时赋值给</span>
              <select className="input select input-sm" value={block.target} onChange={(e) => onChange({ ...block, target: e.target.value })}>
                <option value="">选择数值变量…</option>
                {numeric.map((v) => <option key={v.id} value={v.id}>{v.label}（{v.id}）</option>)}
              </select>
            </label>
            <div className="two-col tight">
              <label className="field mini">
                <span>条件成立时的新值</span>
                <ExprInput value={block.thenExpr} onChange={(thenExpr) => onChange({ ...block, thenExpr })} placeholder="例如 energy + gain * (signal - threshold)" testId={`block-${index}-then`} />
              </label>
              <label className="field mini">
                <span>条件不成立时的新值（留空 = 保持不变）</span>
                <ExprInput value={block.elseExpr} onChange={(elseExpr) => onChange({ ...block, elseExpr })} placeholder="留空，或例如 energy * 0.94" testId={`block-${index}-else`} />
              </label>
            </div>
          </>
        )}

        {block.type === 'event' && (
          <>
            <div className="block-grid cond-grid">
              <label className="field mini grow">
                <span>触发条件 · 左</span>
                <ExprInput value={block.left} onChange={(left) => onChange({ ...block, left })} placeholder="例如 x" testId={`block-${index}-left`} />
              </label>
              <label className="field mini op-field">
                <span>比较</span>
                <select className="input select input-sm" value={block.op} onChange={(e) => onChange({ ...block, op: e.target.value as Comparator })}>
                  {COMPARATORS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </label>
              <label className="field mini grow">
                <span>触发条件 · 右</span>
                <ExprInput value={block.right} onChange={(right) => onChange({ ...block, right })} placeholder="例如 0.8" testId={`block-${index}-right`} />
              </label>
            </div>
            <label className="field mini">
              <span>事件提示文字</span>
              <input className="input input-sm" value={block.message} onChange={(e) => onChange({ ...block, message: e.target.value.slice(0, 80) })} maxLength={80} placeholder="例如 储能越过预警线" data-testid={`block-${index}-message`} />
            </label>
            <Toggle checked={block.once} onChange={(once) => onChange({ ...block, once })} label="只触发一次" hint="关闭后，只要条件持续成立，每一步都会记录事件（最多保留 80 条）" />
          </>
        )}

        {block.type === 'data' && (
          <>
            <div className="block-grid target-grid">
              <label className="field mini">
                <span>目标数据序列</span>
                <select className="input select input-sm" value={block.target} onChange={(e) => onChange({ ...block, target: e.target.value })} data-testid={`block-${index}-target`}>
                  <option value="">选择序列变量…</option>
                  {series.map((v) => <option key={v.id} value={v.id}>{v.label}（{v.id}）</option>)}
                </select>
              </label>
              <label className="field mini">
                <span>操作</span>
                <select className="input select input-sm" value={block.op} onChange={(e) => onChange({ ...block, op: e.target.value as 'push' | 'accumulate' | 'mean' })}>
                  <option value="push">追加：写入新采样值</option>
                  <option value="accumulate">累加：上一项 + 新值</option>
                  <option value="mean">滑动均值：表达式给出窗口长度</option>
                </select>
              </label>
              <label className="field mini grow">
                <span>{block.op === 'mean' ? '窗口长度表达式（如 5）' : '采样值表达式'}</span>
                <ExprInput value={block.expression} onChange={(expression) => onChange({ ...block, expression })} placeholder={block.op === 'mean' ? '5' : '例如 sample'} testId={`block-${index}-expr`} />
              </label>
            </div>
            <p className="block-hint">数据序列不参与数学表达式，只作为历史记录；可以通过输出模块绘制曲线。滑动均值使用此前 N 步的记录（最多 50）。</p>
            {series.length === 0 && <div className="inline-warn">还没有「数据序列」类型的变量。请先到变量区添加一个，并把数据类型设为“数据序列”。</div>}
          </>
        )}

        {block.type === 'output' && (
          <>
            <div className="block-grid target-grid">
              <label className="field mini grow">
                <span>输出标题</span>
                <input className="input input-sm" value={block.title} onChange={(e) => onChange({ ...block, title: e.target.value.slice(0, 30) })} maxLength={30} placeholder="例如 状态变化" data-testid={`block-${index}-title`} />
              </label>
              <label className="field mini">
                <span>显示方式</span>
                <select className="input select input-sm" value={block.display} onChange={(e) => onChange({ ...block, display: e.target.value as OutputBlock['display'] })}>
                  <option value="chart">曲线图</option>
                  <option value="readout">实时读数</option>
                </select>
              </label>
            </div>
            <div className="field mini">
              <span>数据来源（可多选，最多 6 个）</span>
              <div className="source-chips">
                {def.variables.map((v) => {
                  const active = block.sources.includes(v.id);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      className={`chip-btn ${active ? 'active' : ''}`}
                      onClick={() => {
                        if (active) onChange({ ...block, sources: block.sources.filter((s) => s !== v.id) });
                        else if (block.sources.length >= 6) return;
                        else onChange({ ...block, sources: [...block.sources, v.id] });
                      }}
                      aria-pressed={active}
                    >
                      {active ? '✓ ' : '+ '}
                      {v.label}
                      {v.kind === 'series' ? ' · 序列' : ''}
                    </button>
                  );
                })}
                {def.variables.length === 0 && <span className="fine-print">请先添加变量。</span>}
              </div>
            </div>
          </>
        )}
      </div>
    </article>
  );
}

export function createNewBlock(type: Block['type'], def: ExperimentDef): Block | null {
  const numeric = def.variables.filter((v) => v.kind === 'number');
  const series = def.variables.filter((v) => v.kind === 'series');
  const first = numeric[0]?.id ?? '';
  const second = numeric[1]?.id ?? first;
  const id = makeId('b');
  switch (type) {
    case 'math':
      if (!first) return null;
      return { id, type: 'math', target: first, expression: `${first} + 0.1 * (${second} - ${first})` };
    case 'logic':
      if (!first) return null;
      return { id, type: 'logic', left: first, op: '>', right: '0.5', target: first, thenExpr: `${first} * 0.9`, elseExpr: `${first} + 0.05` };
    case 'event':
      if (!first) return null;
      return { id, type: 'event', left: first, op: '>', right: '0.8', message: `${first} 超过阈值 0.8`, once: true };
    case 'data':
      if (!series.length) return null;
      return { id, type: 'data', target: series[0].id, op: 'push', expression: first || '0' };
    case 'output':
      return { id, type: 'output', title: '实验输出', sources: first ? [first] : [], display: 'chart' };
  }
}
