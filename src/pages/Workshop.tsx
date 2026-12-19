import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  CloudUpload,
  Download,
  FileJson,
  FolderOpen,
  Globe2,
  LoaderCircle,
  PencilRuler,
  Play,
  Plus,
  RotateCcw,
  Save,
  Share2,
  Sparkles,
  Trash2,
  Upload,
  WifiOff,
  XCircle,
} from 'lucide-react';
import LabFrame from '../components/LabFrame';
import { Modal, ConfirmModal } from '../components/Modal';
import { Badge, EmptyState, SliderRow, Tabs, Toggle } from '../components/ui';
import { ExperimentRunner } from '../components/ExperimentRunner';
import { useGame } from '../core/store';
import {
  EXPERIMENT_LIMITS,
  makeId,
  publicExperiment,
  validateExperiment,
} from '../core/creator/engine';
import {
  experimentTemplates,
  experimentTypeLabel,
  createBlankExperiment,
  type TemplateInfo,
} from '../core/creator/templates';
import type { Block, CustomExperiment, ExperimentDef, ExperimentType } from '../core/creator/types';
import {
  ShareError,
  buildShareUrl,
  checkApi,
  deleteRemote,
  encodeExperimentPayload,
  publishRemote,
  updateRemote,
} from '../core/share';
import { downloadTextFile } from '../core/storage';
import { formatDateTime } from '../core/format';
import { BlockEditor, BLOCK_TYPE_LABEL, VariableList, createNewBlock } from './workshop/blocks';

type WTab = 'editor' | 'mine' | 'docs';
const AUTOSAVE_KEY = 'idea-lab-editor-autosave-v1';

interface ConfirmState {
  kind: 'discard-new' | 'discard-load' | 'delete' | 'withdraw';
  exp?: CustomExperiment;
}

interface ShareState {
  url: string;
  title: string;
  localOnly: boolean;
  withdrawn?: boolean;
}

function fileNameFor(title: string): string {
  const base = (title || 'experiment').replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 32) || 'experiment';
  return `${base}.idealab.json`;
}

function loadAutosaveFromStorage(): CustomExperiment | null {
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const res = validateExperiment(parsed, { requireOutput: false });
    if (!res.ok || !res.value) return null;
    const meta: CustomExperiment = { ...res.value };
    if (typeof parsed.remoteId === 'string' && /^[A-Za-z0-9_-]{4,40}$/.test(parsed.remoteId)) meta.remoteId = parsed.remoteId;
    if (typeof parsed.editToken === 'string') meta.editToken = parsed.editToken;
    if (typeof parsed.shareUrl === 'string') meta.shareUrl = parsed.shareUrl;
    if (parsed.published === true) meta.published = true;
    if (parsed.localOnly === true) meta.localOnly = true;
    return meta;
  } catch {
    return null;
  }
}

function ImportPanel({ onImport, compact = false }: { onImport: (raw: string) => boolean; compact?: boolean }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 120_000) {
      setError('文件过大（上限 120 KB）。实验定义是轻量 JSON 配置，不包含程序代码。');
      return;
    }
    const content = await file.text();
    if (onImport(content)) {
      setError('');
      setText('');
    } else {
      setError('导入失败：文件内容不是有效的实验定义，或未通过安全校验。请检查后重试。');
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <section className={`panel import-panel ${compact ? 'import-compact' : ''}`}>
      <div className="panel-head compact">
        <div>
          <h2>导入实验 JSON</h2>
          <p>导入只接受声明式 JSON 配置；系统会校验字段、表达式和资源上限，绝不会执行上传的文件或脚本。</p>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => fileRef.current?.click()}>
          <Upload size={15} /> 选择文件
        </button>
        <input ref={fileRef} type="file" accept=".json,application/json" className="sr-only" onChange={(e) => void handleFile(e.target.files?.[0])} data-testid="import-file" />
      </div>
      <textarea
        className="input textarea input-mono"
        rows={compact ? 3 : 5}
        placeholder='粘贴导出的 JSON，例如 {"app":"idea-lab","kind":"experiment","experiment":{...}} 或直接粘贴实验定义对象'
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setError('');
        }}
        spellCheck={false}
        data-testid="import-text"
      />
      {error && <div className="inline-error" role="alert">{error}</div>}
      <div className="btn-row">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={!text.trim()}
          onClick={() => {
            if (onImport(text)) {
              setText('');
              setError('');
            } else setError('导入失败：JSON 无效、字段缺失或未通过安全校验。请查看下方格式说明后重试。');
          }}
          data-testid="import-submit"
        >
          <FileJson size={15} /> 从文本导入
        </button>
        <span className="fine-print">导入的作品会作为新的本地草稿保存，不会覆盖已有作品或自动发布。</span>
      </div>
    </section>
  );
}

export default function Workshop() {
  const { state, saveCustomExperiment, removeCustomExperiment, toast } = useGame();
  const navigate = useNavigate();
  const [tab, setTab] = useState<WTab>('editor');
  const [draft, setDraft] = useState<CustomExperiment | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState('');
  const [autosaveDraft, setAutosaveDraft] = useState<CustomExperiment | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [share, setShare] = useState<ShareState | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [addBlockType, setAddBlockType] = useState<Block['type']>('math');
  const [tagDraft, setTagDraft] = useState('');

  const author = state.profile.name || '匿名研究员';
  const myExperiments = state.progress.customExperiments;

  useEffect(() => {
    setAutosaveDraft(loadAutosaveFromStorage());
  }, []);

  const draftCheck = useMemo(() => (draft ? validateExperiment(draft, { requireOutput: false }) : null), [draft]);
  const publishCheck = useMemo(() => (draft ? validateExperiment(draft, { requireOutput: true }) : null), [draft]);
  const dirty = Boolean(draft && JSON.stringify(draft) !== savedSnapshot);

  useEffect(() => {
    setTagDraft(draft ? draft.tags.join(', ') : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft?.id]);

  // Keep an emergency autosave in localStorage while there are unsaved edits.
  useEffect(() => {
    try {
      if (draft && dirty) localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(draft));
      else localStorage.removeItem(AUTOSAVE_KEY);
    } catch {
      /* storage quota — ignore, explicit save still available */
    }
  }, [draft, dirty]);

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  /* ------------------------------- Draft helpers ------------------------------- */

  const patchDraft = (patch: Partial<CustomExperiment>) => setDraft((prev) => (prev ? { ...prev, ...patch } : prev));
  const replaceDef = (def: ExperimentDef) =>
    setDraft((prev) => (prev ? { ...prev, ...def } : prev));

  const startNew = () => {
    setDraft(null);
    setSavedSnapshot('');
    setTab('editor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const requestNew = () => {
    if (dirty) setConfirm({ kind: 'discard-new' });
    else startNew();
  };

  const useTemplate = (tpl: TemplateInfo) => {
    const now = new Date().toISOString();
    const def = tpl.build(author);
    const exp: CustomExperiment = { ...def, id: makeId('exp'), createdAt: now, updatedAt: now };
    setDraft(exp);
    setSavedSnapshot('');
    setTab('editor');
    toast(`已载入模板「${tpl.name}」。修改后记得保存草稿。`, 'info');
  };

  const startBlank = (type: ExperimentType) => {
    const now = new Date().toISOString();
    const def = createBlankExperiment(type, author);
    setDraft({ ...def, id: makeId('exp'), createdAt: now, updatedAt: now });
    setSavedSnapshot('');
    setTab('editor');
  };

  const doLoad = (exp: CustomExperiment) => {
    setDraft({ ...exp });
    setSavedSnapshot(JSON.stringify(exp));
    setTab('editor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const requestLoad = (exp: CustomExperiment) => {
    if (dirty && draft?.id !== exp.id) setConfirm({ kind: 'discard-load', exp });
    else doLoad(exp);
  };

  const saveDraft = (opts: { silent?: boolean } = {}): CustomExperiment | null => {
    if (!draft) return null;
    if (!draftCheck?.ok || !draftCheck.value) {
      if (!opts.silent) toast('还不能保存：请先修正校验问题（标题、简介、变量与模块表达式）。', 'warn');
      return null;
    }
    const now = new Date().toISOString();
    const clean = draftCheck.value;
    const existed = myExperiments.some((e) => e.id === draft.id);
    const next: CustomExperiment = {
      ...draft,
      ...clean,
      id: draft.id,
      author: draft.author.trim() || author,
      createdAt: draft.createdAt ?? now,
      updatedAt: now,
    };
    setDraft(next);
    setSavedSnapshot(JSON.stringify(next));
    saveCustomExperiment(next, !existed);
    if (!opts.silent) toast(existed ? '草稿已更新。' : '草稿已保存。', 'success');
    return next;
  };

  const doDelete = (exp: CustomExperiment) => {
    removeCustomExperiment(exp.id);
    if (draft?.id === exp.id) {
      setDraft(null);
      setSavedSnapshot('');
    }
    toast(exp.remoteId ? '本地草稿已删除；远端公开实验请先撤回或到管理端处理。' : '本地草稿已删除。', 'info');
  };

  /* --------------------------------- Blocks --------------------------------- */

  const updateBlock = (index: number, block: Block) => {
    if (!draft) return;
    patchDraft({ blocks: draft.blocks.map((b, i) => (i === index ? block : b)) });
  };
  const moveBlock = (index: number, dir: -1 | 1) => {
    if (!draft) return;
    const j = index + dir;
    if (j < 0 || j >= draft.blocks.length) return;
    const next = [...draft.blocks];
    [next[index], next[j]] = [next[j], next[index]];
    patchDraft({ blocks: next });
  };
  const duplicateBlock = (index: number) => {
    if (!draft) return;
    if (draft.blocks.length >= EXPERIMENT_LIMITS.maxBlocks) {
      toast(`模块最多 ${EXPERIMENT_LIMITS.maxBlocks} 个。`, 'warn');
      return;
    }
    const copy = { ...draft.blocks[index], id: makeId('b') } as Block;
    const next = [...draft.blocks];
    next.splice(index + 1, 0, copy);
    patchDraft({ blocks: next });
  };
  const removeBlock = (index: number) => {
    if (!draft) return;
    patchDraft({ blocks: draft.blocks.filter((_, i) => i !== index) });
  };
  const addBlock = () => {
    if (!draft) return;
    if (draft.blocks.length >= EXPERIMENT_LIMITS.maxBlocks) {
      toast(`模块最多 ${EXPERIMENT_LIMITS.maxBlocks} 个。`, 'warn');
      return;
    }
    const block = createNewBlock(addBlockType, draft);
    if (!block) {
      toast(addBlockType === 'data' ? '请先添加一个「数据序列」类型的变量，再添加数据模块。' : '请先添加至少一个数值变量，再添加这个模块。', 'warn');
      return;
    }
    patchDraft({ blocks: [...draft.blocks, block] });
  };

  /* ------------------------------ Import / export ------------------------------ */

  const exportExperiment = (exp: ExperimentDef, silent = false) => {
    const pub = publicExperiment(exp as unknown as Record<string, unknown>);
    const payload = { app: 'idea-lab', kind: 'experiment', version: 1, exportedAt: new Date().toISOString(), experiment: pub };
    downloadTextFile(fileNameFor(exp.title), JSON.stringify(payload, null, 2));
    if (!silent) toast('实验 JSON 已导出（不包含任何编辑凭据或本地私密信息）。', 'success');
  };

  const importExperiment = (raw: string): boolean => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return false;
    }
    let candidate: unknown = parsed;
    if (parsed && typeof parsed === 'object' && 'experiment' in parsed) candidate = (parsed as { experiment: unknown }).experiment;
    const result = validateExperiment(candidate, { requireOutput: true });
    if (!result.ok || !result.value) {
      const msg = result.issues.slice(0, 3).map((i) => i.message).join('；');
      toast(`导入被拒绝：${msg || '未通过安全校验'}`, 'error');
      return false;
    }
    const def = result.value;
    const now = new Date().toISOString();
    const existingIds = new Set(myExperiments.map((e) => e.id));
    let id = makeId('exp');
    while (existingIds.has(id)) id = makeId('exp');
    const exp: CustomExperiment = {
      ...def,
      id,
      author: def.author || author,
      createdAt: now,
      updatedAt: now,
      published: false,
    };
    saveCustomExperiment(exp, true);
    setDraft(exp);
    setSavedSnapshot(JSON.stringify(exp));
    setTab('editor');
    toast(`已导入「${def.title}」并保存为本地草稿。`, 'success');
    return true;
  };

  /* -------------------------------- Publishing -------------------------------- */

  const openShare = (exp: CustomExperiment) => {
    const url = exp.remoteId ? buildShareUrl(null, exp.remoteId) : exp.shareUrl || buildShareUrl(exp);
    setShare({ url, title: exp.title, localOnly: !exp.remoteId });
  };

  const copyShare = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast('分享链接已复制到剪贴板。', 'success');
    } catch {
      toast('浏览器未允许自动复制，请长按或手动选择链接。', 'warn');
    }
  };

  const publish = async () => {
    if (!draft || publishing) return;
    if (!publishCheck?.ok || !publishCheck.value) {
      toast('发布前请先修正校验问题：至少需要 1 个输出模块，并确保所有表达式有效。', 'warn');
      return;
    }
    let current = draft;
    const savedAlready = myExperiments.find((e) => e.id === draft.id);
    if (!savedAlready || dirty) {
      const saved = saveDraft({ silent: true });
      if (!saved) return;
      current = saved;
    }
    const clean = validateExperiment(current, { requireOutput: true }).value!;
    const now = new Date().toISOString();
    setPublishing(true);
    try {
      const api = await checkApi();
      if (current.remoteId) {
        if (!current.editToken) throw new ShareError('这份作品缺少编辑凭据，无法更新远端版本。可以撤回后重新发布。');
        if (!api) throw new ShareError('分享服务当前不可用，无法更新已发布的实验。请稍后再试。');
        await updateRemote(current.remoteId, clean, current.editToken);
        const next: CustomExperiment = { ...current, ...clean, id: current.id, published: true, localOnly: false, shareUrl: buildShareUrl(null, current.remoteId), updatedAt: now };
        setDraft(next);
        setSavedSnapshot(JSON.stringify(next));
        saveCustomExperiment(next, false);
        setShare({ url: next.shareUrl!, title: next.title, localOnly: false });
        toast('公开实验已更新，实验广场将立即生效。', 'success');
      } else if (api) {
        const res = await publishRemote(clean, state.profile.id);
        const next: CustomExperiment = {
          ...current,
          ...clean,
          id: current.id,
          remoteId: res.id,
          editToken: res.editToken,
          published: true,
          localOnly: false,
          shareUrl: buildShareUrl(null, res.id),
          updatedAt: now,
        };
        setDraft(next);
        setSavedSnapshot(JSON.stringify(next));
        saveCustomExperiment(next, false);
        setShare({ url: next.shareUrl!, title: next.title, localOnly: false });
        toast('已发布到实验广场，其他研究员现在可以运行你的实验。', 'success');
      } else {
        const next: CustomExperiment = {
          ...current,
          ...clean,
          id: current.id,
          published: true,
          localOnly: true,
          shareUrl: buildShareUrl(clean),
          updatedAt: now,
        };
        setDraft(next);
        setSavedSnapshot(JSON.stringify(next));
        saveCustomExperiment(next, false);
        setShare({ url: next.shareUrl!, title: next.title, localOnly: true });
        toast('当前未连接分享服务器：已生成可分享链接，并加入本机实验广场。', 'success');
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : '发布失败，请稍后再试。', 'error');
    } finally {
      setPublishing(false);
    }
  };

  const withdraw = async (exp: CustomExperiment) => {
    setPublishing(true);
    try {
      const wasRemote = Boolean(exp.remoteId);
      if (exp.remoteId) {
        const api = await checkApi();
        if (!api) throw new ShareError('分享服务当前不可用，暂时无法撤回远端作品。请稍后再试。');
        if (!exp.editToken) throw new ShareError('缺少编辑凭据，无法撤回这份远端作品。');
        await deleteRemote(exp.remoteId, exp.editToken);
      }
      const next: CustomExperiment = { ...exp, remoteId: undefined, editToken: undefined, shareUrl: undefined, published: false, localOnly: undefined, updatedAt: new Date().toISOString() };
      const existed = myExperiments.some((e) => e.id === exp.id);
      saveCustomExperiment(next, !existed);
      if (draft?.id === exp.id) {
        setDraft(next);
        setSavedSnapshot(JSON.stringify(next));
      }
      toast(wasRemote ? '作品已从实验广场撤回，原来的实验链接将不再可用。已导出的 JSON 文件无法远程收回。' : '已取消公开分享标记。', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : '撤回失败。', 'error');
    } finally {
      setPublishing(false);
    }
  };

  /* ---------------------------------- Tabs ---------------------------------- */

  const tabs = [
    { id: 'editor', label: '创作编辑器' },
    { id: 'mine', label: '我的作品', badge: myExperiments.length },
    { id: 'docs', label: '模块手册' },
  ];

  const confirmCopy = (() => {
    if (!confirm) return { title: '', description: '', confirmLabel: '确认', action: () => {} };
    if (confirm.kind === 'discard-new') {
      return { title: '放弃未保存的修改？', description: '当前草稿有尚未保存的修改。新建实验会丢弃这些修改（自动恢复副本也会被覆盖）。', confirmLabel: '放弃并新建', action: startNew };
    }
    if (confirm.kind === 'discard-load' && confirm.exp) {
      const exp = confirm.exp;
      return { title: '放弃未保存的修改并打开？', description: `当前编辑内容尚未保存。打开「${exp.title}」会丢弃这些修改。`, confirmLabel: '放弃并打开', action: () => doLoad(exp) };
    }
    if (confirm.kind === 'delete' && confirm.exp) {
      const exp = confirm.exp;
      return {
        title: `删除本地作品「${exp.title}」？`,
        description: exp.remoteId ? '这会删除本机保存的草稿副本；已经发布到广场的远端作品仍会保留，如需下架请先在编辑器中撤回。' : '这会从本机作品中删除这份作品，无法恢复。已导出的文件不受影响。',
        confirmLabel: '删除本地作品',
        action: () => doDelete(exp),
      };
    }
    if (confirm.kind === 'withdraw' && confirm.exp) {
      const exp = confirm.exp;
      return {
        title: '撤回公开作品？',
        description: exp.remoteId ? '撤回后，该实验会从实验广场移除，通过实验广场链接访问会失败。已经导出或另行保存的 JSON 文件不受影响。' : '这会取消公开分享标记，并停止在实验广场展示这份作品；本地草稿仍会保留。',
        confirmLabel: '确认撤回',
        action: () => void withdraw(exp),
      };
    }
    return { title: '', description: '', confirmLabel: '确认', action: () => {} };
  })();

  const statusBadge = (exp: CustomExperiment) => {
    if (exp.published && exp.remoteId) return <Badge tone="success"><Globe2 size={12} /> 已公开 · 广场同步</Badge>;
    if (exp.published) return <Badge tone="amber"><Share2 size={12} /> 分享链接 · 仅本机</Badge>;
    return <Badge>草稿</Badge>;
  };

  const blockTypeDescriptions: Record<Block['type'], string> = {
    math: '给变量赋一个新值',
    logic: '按条件选择两条赋值路径',
    event: '条件满足时记录一条事件',
    data: '向数据序列写入、累加或求均值',
    output: '显示曲线或实时读数',
  };

  return (
    <LabFrame
      lab="workshop"
      actions={
        <button type="button" className="btn btn-primary" onClick={requestNew} data-testid="workshop-new">
          <Plus size={16} /> 新建实验
        </button>
      }
      subnav={<Tabs tabs={tabs} active={tab} onChange={(id) => setTab(id as WTab)} ariaLabel="自由创造工坊" className="lab-tabs" />}
    >
      {/* ================================ EDITOR ================================ */}
      {tab === 'editor' && !draft && (
        <div className="starter">
          {autosaveDraft && (
            <section className="panel autosave-banner" data-testid="autosave-banner">
              <div>
                <div className="eyebrow"><RotateCcw size={13} /> 发现未保存的编辑副本</div>
                <h2>「{autosaveDraft.title || '未命名实验'}」</h2>
                <p>上次离开编辑器时，这份草稿还有未保存的修改。自动恢复副本只保存在当前浏览器中。</p>
              </div>
              <div className="btn-row">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setDraft(autosaveDraft);
                    setSavedSnapshot('');
                    setAutosaveDraft(null);
                    setTab('editor');
                  }}
                  data-testid="autosave-restore"
                >
                  恢复这份草稿
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    localStorage.removeItem(AUTOSAVE_KEY);
                    setAutosaveDraft(null);
                  }}
                >
                  丢弃
                </button>
              </div>
            </section>
          )}
          <section className="starter-hero panel">
            <div>
              <div className="eyebrow">CREATION WORKSHOP · <Sparkles size={13} /></div>
              <h2>把你脑子里的规则搭出来</h2>
              <p>用变量、数学运算、逻辑条件、事件、数据序列和输出模块组成一台安全、可运行的小机器。所有实验都是声明式 JSON，由内置规则引擎逐条解释，不执行任何上传的脚本。</p>
            </div>
            <div className="starter-orbit" aria-hidden="true">
              <span className="orb-core" />
              <span className="orb-ring ring-a" />
              <span className="orb-ring ring-b" />
            </div>
          </section>

          <section>
            <div className="section-heading">
              <div>
                <div className="eyebrow">从模板起步</div>
                <h2>挑一个现成的规则结构</h2>
              </div>
              <button type="button" className="btn btn-ghost" onClick={() => setTab('mine')}>
                <FolderOpen size={16} /> 打开我的作品（{myExperiments.length}）
              </button>
            </div>
            <div className="template-grid">
              {experimentTemplates.map((tpl) => (
                <article key={tpl.key} className="template-card panel">
                  <Badge tone={tpl.type === 'logic' ? 'violet' : tpl.type === 'data' ? 'success' : 'accent'}>{tpl.badge}</Badge>
                  <h3>{tpl.name}</h3>
                  <p>{tpl.description}</p>
                  <button type="button" className="btn btn-ghost btn-block" onClick={() => useTemplate(tpl)} data-testid={`template-${tpl.key}`}>
                    使用这个模板 <ArrowRight size={15} />
                  </button>
                </article>
              ))}
            </div>
          </section>

          <section>
            <div className="section-heading">
              <div>
                <div className="eyebrow">从零开始</div>
                <h2>创建空白实验</h2>
              </div>
            </div>
            <div className="blank-grid">
              {(
                [
                  ['dynamic', '动力学模型', '状态变量随时间相互影响，适合种群、反馈与增长。'],
                  ['logic', '逻辑规则', '按阈值或条件分支更新状态，适合控制与判定。'],
                  ['data', '数据流', '把实时输入写成序列，做累加、平滑与输出。'],
                ] as [ExperimentType, string, string][]
              ).map(([type, name, desc]) => (
                <button key={type} type="button" className="blank-card panel" onClick={() => startBlank(type)} data-testid={`blank-${type}`}>
                  <PencilRuler size={20} />
                  <strong>{name}</strong>
                  <span>{desc}</span>
                  <em>创建空白结构 →</em>
                </button>
              ))}
            </div>
          </section>

          <ImportPanel onImport={importExperiment} compact />
        </div>
      )}

      {tab === 'editor' && draft && (
        <div className="workshop-wrap">
          <div className="panel editor-topbar">
            <div className="editor-title-wrap">
              <span className={`draft-dot ${dirty ? 'dirty' : ''}`} />
              <input
                className="editor-title-input"
                value={draft.title}
                onChange={(e) => patchDraft({ title: e.target.value.slice(0, EXPERIMENT_LIMITS.maxTitle) })}
                placeholder="实验标题"
                maxLength={EXPERIMENT_LIMITS.maxTitle}
                data-testid="editor-title"
              />
              <span className="editor-save-state" data-testid="editor-save-state">{dirty ? '有未保存修改' : '已保存'}</span>
              {statusBadge(draft)}
            </div>
            <div className="editor-actions">
              <button type="button" className="btn btn-ghost btn-sm" onClick={requestNew} title="新建实验">
                <Plus size={15} /> 新建
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => exportExperiment(draft)} data-testid="editor-export">
                <Download size={15} /> 导出
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => saveDraft()} disabled={!draftCheck?.ok || !dirty} data-testid="editor-save" title={!draftCheck?.ok ? '请先修正校验问题' : '保存到本机作品'}>
                <Save size={15} /> 保存草稿
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => void publish()} disabled={!publishCheck?.ok || publishing} data-testid="editor-publish" title={!publishCheck?.ok ? '需要至少 1 个有效输出模块' : '发布或更新公开实验'}>
                {publishing ? <LoaderCircle size={15} className="spin" /> : draft.remoteId ? <CloudUpload size={15} /> : <Globe2 size={15} />}
                {draft.remoteId ? '更新公开实验' : draft.published ? '更新分享信息' : '发布公开实验'}
              </button>
              {(draft.published || draft.remoteId) && (
                <>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => openShare(draft)} data-testid="editor-share">
                    <Share2 size={15} /> 分享
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm danger-text" onClick={() => setConfirm({ kind: 'withdraw', exp: draft })} disabled={publishing} data-testid="editor-withdraw">
                    <XCircle size={15} /> 撤回
                  </button>
                </>
              )}
            </div>
          </div>

          {(!draftCheck?.ok || !publishCheck?.ok) && (
            <div className="inline-warn validation-box" data-testid="editor-issues" role="status">
              <div className="validation-head">
                <b>校验提示</b>
                <span>{draftCheck?.ok ? '保存可以通过；发布前还需要补上输出模块。' : '修正以下问题后即可保存草稿。'}</span>
              </div>
              <ul>
                {(draftCheck?.ok ? publishCheck?.issues ?? [] : draftCheck?.issues ?? []).slice(0, 6).map((issue, i) => (
                  <li key={i}><code>{issue.path}</code> {issue.message}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="workshop-grid">
            <div className="editor-col">
              <section className="panel editor-section">
                <div className="section-title-row">
                  <h2>基本信息</h2>
                  <span className="fine-print">{experimentTypeLabel[draft.type]} · {draft.blocks.length} 个模块 · {draft.variables.length} 个变量</span>
                </div>
                <div className="two-col">
                  <label className="field">
                    <span>简介（1–300 字）</span>
                    <textarea className="input textarea" rows={3} value={draft.summary} onChange={(e) => patchDraft({ summary: e.target.value.slice(0, EXPERIMENT_LIMITS.maxSummary) })} placeholder="用一两句话说明这个实验让玩家观察什么。" maxLength={EXPERIMENT_LIMITS.maxSummary} data-testid="editor-summary" />
                  </label>
                  <div className="stack-col tight-stack">
                    <div className="two-col tight">
                      <label className="field">
                        <span>实验类型</span>
                        <select className="input select" value={draft.type} onChange={(e) => patchDraft({ type: e.target.value as ExperimentType })}>
                          <option value="dynamic">动力学模型</option>
                          <option value="logic">逻辑规则</option>
                          <option value="data">数据流</option>
                        </select>
                      </label>
                      <label className="field">
                        <span>作者署名</span>
                        <input className="input" value={draft.author} onChange={(e) => patchDraft({ author: e.target.value.slice(0, EXPERIMENT_LIMITS.maxAuthor) })} maxLength={EXPERIMENT_LIMITS.maxAuthor} />
                      </label>
                    </div>
                    <label className="field">
                      <span>标签（用逗号分隔，最多 6 个）</span>
                      <input
                        className="input"
                        value={tagDraft}
                        onChange={(e) => setTagDraft(e.target.value)}
                        onBlur={() => {
                          const tags = Array.from(new Set(tagDraft.split(/[,，、\s]+/).map((t) => t.replace(/^#/, '').trim().slice(0, EXPERIMENT_LIMITS.maxTagLength)).filter(Boolean))).slice(0, EXPERIMENT_LIMITS.maxTags);
                          patchDraft({ tags });
                          setTagDraft(tags.join(', '));
                        }}
                        placeholder="例如：反馈, 生态, 阈值"
                      />
                    </label>
                  </div>
                </div>
                <label className="field">
                  <span>操作说明（显示在运行页，告诉玩家可以调什么、观察什么）</span>
                  <textarea className="input textarea" rows={3} value={draft.instructions} onChange={(e) => patchDraft({ instructions: e.target.value.slice(0, EXPERIMENT_LIMITS.maxInstructions) })} placeholder="例如：点击运行后拖动「速率」滑块，观察曲线如何变化。" maxLength={EXPERIMENT_LIMITS.maxInstructions} data-testid="editor-instructions" />
                </label>
              </section>

              <section className="panel editor-section">
                <div className="section-title-row">
                  <div>
                    <h2>变量</h2>
                    <p className="fine-print">标识符用于表达式，显示名用于界面。把角色设为“实时输入”，玩家就能在运行中拖动它。</p>
                  </div>
                </div>
                <VariableList def={draft} onChange={replaceDef} />
              </section>

              <section className="panel editor-section">
                <div className="section-title-row">
                  <div>
                    <h2>模块流程</h2>
                    <p className="fine-print">每一步都从上到下执行一次。你可以调整顺序，看看同样的规则换一个顺序会发生什么。</p>
                  </div>
                  <span className="count-pill">{draft.blocks.length} / {EXPERIMENT_LIMITS.maxBlocks}</span>
                </div>
                <div className="block-list">
                  {draft.blocks.map((b, i) => (
                    <BlockEditor
                      key={b.id}
                      block={b}
                      index={i}
                      total={draft.blocks.length}
                      def={draft}
                      onChange={(nb) => updateBlock(i, nb)}
                      onMove={(dir) => moveBlock(i, dir)}
                      onDuplicate={() => duplicateBlock(i)}
                      onRemove={() => removeBlock(i)}
                    />
                  ))}
                  {draft.blocks.length === 0 && <p className="hex-placeholder">还没有模块。从下方添加第一个数学运算或输出模块。</p>}
                </div>
                <div className="add-block-bar">
                  <select className="input select" value={addBlockType} onChange={(e) => setAddBlockType(e.target.value as Block['type'])} aria-label="要添加的模块类型" data-testid="add-block-type">
                    {(Object.keys(BLOCK_TYPE_LABEL) as Block['type'][]).map((t) => (
                      <option key={t} value={t}>{BLOCK_TYPE_LABEL[t]} — {blockTypeDescriptions[t]}</option>
                    ))}
                  </select>
                  <button type="button" className="btn btn-primary" onClick={addBlock} data-testid="add-block">
                    <Plus size={16} /> 添加模块
                  </button>
                </div>
                <div className="available-vars">
                  <span>可用变量：</span>
                  {draft.variables.map((v) => (
                    <code key={v.id}>{v.id}{v.kind === 'series' ? ' · 序列' : ''}</code>
                  ))}
                  {draft.variables.length === 0 && <span>暂无</span>}
                  <span className="fine-print">数学表达式支持 + − * / ^、括号、sin/cos/tan/exp/ln/log/sqrt/abs/min/max/clamp/mod/pow。</span>
                </div>
              </section>

              <section className="panel editor-section">
                <h2>运行设置与说明</h2>
                <div className="control-grid">
                  <SliderRow label="每步间隔" value={draft.settings.tickMs} min={60} max={1000} step={10} unit="ms" onChange={(v) => patchDraft({ settings: { ...draft.settings, tickMs: Math.round(v) } })} hint="60 ms（快）→ 1000 ms（慢）" />
                  <SliderRow label="最大步数" value={draft.settings.maxTicks} min={20} max={500} step={10} unit="步" onChange={(v) => patchDraft({ settings: { ...draft.settings, maxTicks: Math.round(v) } })} hint="到达后自动停止" />
                </div>
                <Toggle checked={draft.settings.autoPlay} onChange={(autoPlay) => patchDraft({ settings: { ...draft.settings, autoPlay } })} label="打开运行页时自动开始" hint="关闭时由玩家点击“运行”开始（推荐）" />
                <label className="field">
                  <span>操作说明（与上方同步）</span>
                  <textarea className="input textarea" rows={2} value={draft.instructions} onChange={(e) => patchDraft({ instructions: e.target.value.slice(0, EXPERIMENT_LIMITS.maxInstructions) })} maxLength={EXPERIMENT_LIMITS.maxInstructions} placeholder="告诉玩家：点击运行后可以调什么、观察什么、尝试验证什么。" />
                </label>
              </section>
            </div>

            <div className="preview-col">
              <section className="panel preview-panel">
                <div className="panel-head compact">
                  <div>
                    <div className="eyebrow">SAFE RULE ENGINE · LIVE PREVIEW</div>
                    <h2>运行预览</h2>
                  </div>
                  <Badge tone="accent">{experimentTypeLabel[draft.type]}</Badge>
                </div>
                <p className="fine-print preview-note">预览与实验广场使用同一个受限规则引擎。空闲时修改配置会自动重置预览；运行中修改后，点击重置即可载入新配置。所有计算都有步数、变量和表达式长度上限。</p>
                <ExperimentRunner def={draft as ExperimentDef} testId="workshop-runner" />
              </section>
              <section className="panel publish-checks">
                <h3>发布前检查</h3>
                <div className={`check-line ${draftCheck?.ok ? 'pass' : ''}`}>{draftCheck?.ok ? <CheckCircle2 size={16} /> : <XCircle size={16} />} 定义结构、变量与表达式有效</div>
                <div className={`check-line ${(publishCheck?.ok ?? false) ? 'pass' : ''}`}>{(publishCheck?.ok ?? false) ? <CheckCircle2 size={16} /> : <XCircle size={16} />} 至少包含 1 个输出模块</div>
                <div className={`check-line ${draft.summary.trim() ? 'pass' : ''}`}>{draft.summary.trim() ? <CheckCircle2 size={16} /> : <XCircle size={16} />} 有简介与操作说明</div>
                <div className="publish-buttons">
                  <button type="button" className="btn btn-primary btn-block" onClick={() => void publish()} disabled={!publishCheck?.ok || publishing} data-testid="publish-bottom">
                    {publishing ? <LoaderCircle size={15} className="spin" /> : <Globe2 size={15} />} {draft.remoteId ? '更新公开实验' : draft.published ? '更新分享信息' : '发布公开实验'}
                  </button>
                  <p className="fine-print">连接分享服务时，作品会进入公共实验广场；纯静态部署时，会生成一段可分享链接并保存在本机广场。无论哪种方式，都不会执行上传的代码。</p>
                </div>
              </section>
            </div>
          </div>
        </div>
      )}

      {/* ================================= MINE ================================= */}
      {tab === 'mine' && (
        <div className="mine-wrap">
          <div className="section-heading">
            <div>
              <div className="eyebrow">MY CREATIONS</div>
              <h2>我的作品</h2>
              <p>草稿只保存在当前浏览器。公开到分享服务后，其他研究员可以在实验广场运行；“仅本机”表示当前是纯静态部署，通过链接分享。</p>
            </div>
            <div className="btn-row">
              <button type="button" className="btn btn-primary" onClick={requestNew}>
                <Plus size={16} /> 新建实验
              </button>
            </div>
          </div>
          {myExperiments.length === 0 ? (
            <EmptyState icon={<PencilRuler size={26} />} title="还没有原创实验">
              从模板开始，或到「创作编辑器」创建一份空白规则，保存后就会出现在这里。
              <div className="btn-row center">
                <button type="button" className="btn btn-primary" onClick={() => setTab('editor')}>去创作第一份实验</button>
              </div>
            </EmptyState>
          ) : (
            <div className="my-list">
              {myExperiments.map((exp) => (
                <article key={exp.id} className="panel my-card" data-testid={`my-exp-${exp.id}`}>
                  <div className="my-card-main">
                    <div className="my-card-badges">
                      {statusBadge(exp)}
                      <Badge tone="accent">{experimentTypeLabel[exp.type]}</Badge>
                    </div>
                    <h3>{exp.title}</h3>
                    <p>{exp.summary || '（暂无简介）'}</p>
                    <div className="my-card-meta">
                      <span>{exp.variables.length} 个变量 · {exp.blocks.length} 个模块</span>
                      <span>更新于 {formatDateTime(new Date(exp.updatedAt ?? exp.createdAt ?? Date.now()).getTime())}</span>
                    </div>
                  </div>
                  <div className="my-card-actions">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => requestLoad(exp)}>
                      <PencilRuler size={14} /> 编辑
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        if (exp.remoteId) navigate(`/play?id=${encodeURIComponent(exp.remoteId)}`);
                        else navigate(`/play?d=${encodeExperimentPayload(exp)}&local=1`);
                      }}
                    >
                      <Play size={14} /> 运行
                    </button>
                    {(exp.published || exp.remoteId) && (
                      <>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => openShare(exp)}>
                          <Share2 size={14} /> 分享
                        </button>
                        <button type="button" className="btn btn-ghost btn-sm danger-text" onClick={() => setConfirm({ kind: 'withdraw', exp })}>
                          <XCircle size={14} /> 撤回
                        </button>
                      </>
                    )}
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => exportExperiment(exp)}>
                      <Download size={14} /> 导出
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm danger-text" onClick={() => setConfirm({ kind: 'delete', exp })} data-testid={`delete-${exp.id}`}>
                      <Trash2 size={14} /> 删除
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
          <ImportPanel onImport={importExperiment} />
        </div>
      )}

      {/* ================================= DOCS ================================= */}
      {tab === 'docs' && (
        <div className="docs-wrap">
          <section className="panel docs-hero">
            <BookOpen size={24} />
            <div>
              <div className="eyebrow">MODULE HANDBOOK</div>
              <h2>模块手册与安全边界</h2>
              <p>自由创造工坊不是在运行代码，而是在解释一份声明式 JSON。每个模块能做什么、不能做什么，都写在这里。</p>
            </div>
          </section>
          <div className="docs-grid">
            {(Object.keys(BLOCK_TYPE_LABEL) as Block['type'][]).map((t) => (
              <section key={t} className="panel doc-card">
                <Badge tone={t === 'output' ? 'accent' : t === 'logic' ? 'violet' : t === 'event' ? 'amber' : t === 'data' ? 'success' : 'default'}>{BLOCK_TYPE_LABEL[t]}</Badge>
                <h3>{{
                  math: '变量 ← 表达式',
                  logic: '如果 条件 那么 新值 否则 新值',
                  event: '条件成立时记录事件',
                  data: '数据序列的三种写入方式',
                  output: '曲线或数字读数',
                }[t]}</h3>
                <p>{{
                  math: '每执行到这一步，就用当前变量值计算表达式并赋给目标变量。结果会被限制在变量设定的最小/最大值之间；出现除以零或非有限数值时，实验会安全停止并报错。',
                  logic: '先计算左右表达式并按比较运算符判断。成立执行“then 表达式”，不成立执行“else 表达式”（留空则保持原值）。',
                  event: '条件成立时向运行记录写入一条事件。勾选“只触发一次”可避免重复刷屏；事件同时显示在运行页底部。',
                  data: 'push 追加采样值；accumulate 在当前末项上加新值；mean 把表达式四舍五入为 1–50 的窗口长度，写入此前 N 项的滑动均值（序列为空时写入 0）。',
                  output: 'chart 绘制所选变量随时间的变化；readout 以数字卡片显示最新值。单个输出最多选择 6 个来源，可同时选择数值变量与数据序列。',
                }[t]}</p>
              </section>
            ))}
          </div>
          <div className="docs-two">
            <section className="panel doc-card">
              <h3>表达式语法</h3>
              <p>表达式只由本项目的解析器计算（不使用 eval 或 new Function）。支持数字、括号、变量标识符、<code>+ - * / ^</code>、隐式乘法（<code>2x</code>），以及下列函数：</p>
              <div className="doc-code">
                <code>sin cos tan asin acos atan sinh cosh tanh</code>
                <code>exp ln log log10 log2 sqrt cbrt abs sign</code>
                <code>floor ceil round min max pow atan2 clamp mod</code>
                <code>常量：pi e tau</code>
              </div>
              <p>每个表达式最长 {EXPERIMENT_LIMITS.maxExprLength} 字符；变量必须先定义，标识符区分大小写，不能与函数或常量重名。</p>
            </section>
            <section className="panel doc-card">
              <h3>运行与资源上限</h3>
              <ul className="doc-list">
                <li>变量最多 {EXPERIMENT_LIMITS.maxVariables} 个，模块最多 {EXPERIMENT_LIMITS.maxBlocks} 个。</li>
                <li>每步间隔 {EXPERIMENT_LIMITS.minTickMs}–{EXPERIMENT_LIMITS.maxTickMs} ms，最大 {EXPERIMENT_LIMITS.maxTicks} 步，运行到上限自动停止。</li>
                <li>所有赋值都会限制在变量范围内；非有限数值立即中止并提示。</li>
                <li>导入、发布与打开分享链接时都会重新校验结构、类型、范围和内容。</li>
                <li>JSON 只是数据：不包含 HTML、脚本、网络请求或文件访问。公开分享链接由受限规则引擎解释执行。</li>
              </ul>
            </section>
            <section className="panel doc-card">
              <h3>发布、更新与撤回</h3>
              <p>连接分享服务（本地 `npm run dev` / `npm start` 或部署后端）时，发布的作品进入公共实验广场，更新和撤回即时生效。纯静态部署（如 GitHub Pages）没有后端，发布后会生成一条把实验配置编码在地址中的分享链接，任何拿到链接的人都能打开并运行；作品同时出现在本机广场。链接分享不依赖服务器，但也因此无法远程撤回已经复制出去的链接。</p>
            </section>
          </div>
          <ImportPanel onImport={importExperiment} compact />
        </div>
      )}

      {/* ================================= MODALS ================================= */}
      <ConfirmModal
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        title={confirmCopy.title}
        description={confirmCopy.description}
        confirmLabel={confirmCopy.confirmLabel}
        danger={confirm?.kind === 'delete' || confirm?.kind === 'withdraw'}
        onConfirm={confirmCopy.action}
      />

      <Modal open={Boolean(share)} onClose={() => setShare(null)} size="md" eyebrow="PUBLIC SHARE" title="分享你的实验" testId="share-modal">
        {share && (
          <div className="share-modal">
            <h3>{share.title}</h3>
            {share.localOnly ? (
              <div className="callout callout-warn">
                <b><WifiOff size={14} /> 链接分享模式（当前未连接分享服务器）</b>
                <span>
                  这条链接把实验配置编码在地址中，其他人在任何能访问本站的设备上打开即可运行，不需要你的浏览器数据。作品也会保存在本机广场的「本机发布」中；但其他访问者不会在公共广场自动看到它，除非你直接把链接发给他们。
                </span>
              </div>
            ) : (
              <div className="callout callout-good">
                <b><Globe2 size={14} /> 已发布到实验广场</b>
                <span>其他研究员可以在实验广场浏览并运行这份实验。此链接通过作品 ID 访问：你在编辑器中更新或撤回后，访问效果会同步改变。</span>
              </div>
            )}
            <div className="share-url-row">
              <input className="input input-mono" readOnly value={share.url} onFocus={(e) => e.target.select()} data-testid="share-url" aria-label="分享链接" />
              <button type="button" className="btn btn-primary" onClick={() => void copyShare(share.url)} data-testid="share-copy">
                <Share2 size={15} /> 复制链接
              </button>
            </div>
            <div className="btn-row">
              <button type="button" className="btn btn-ghost" onClick={() => setShare(null)}>关闭</button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setShare(null);
                  setTab('mine');
                }}
              >
                <FolderOpen size={15} /> 我的作品
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setShare(null);
                  navigate('/gallery');
                }}
              >
                <Globe2 size={15} /> 去实验广场
              </button>
            </div>
            <p className="fine-print">分享内容只包含实验标题、简介、作者署名、标签、变量、模块与设置，不包含你的本地存档、邮箱、编辑凭据或其他作品。</p>
          </div>
        )}
      </Modal>

    </LabFrame>
  );
}
