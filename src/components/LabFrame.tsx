import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpenText,
  Download,
  Lightbulb,
  Plus,
  ScrollText,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { LAB_BY_ID } from '../core/labs';
import { useGame } from '../core/store';
import type { Hypothesis, HypothesisStatus, LabId } from '../core/types';
import { downloadTextFile } from '../core/storage';
import { formatDateTime } from '../core/format';
import { Badge, EmptyState, Tabs } from './ui';
import { ConfirmModal, Modal } from './Modal';

const STATUS_LABEL: Record<HypothesisStatus, string> = {
  open: '待验证',
  supported: '得到支持',
  refuted: '被反驳',
  inconclusive: '暂无定论',
};
const STATUS_TONE: Record<HypothesisStatus, 'default' | 'success' | 'danger' | 'warn'> = {
  open: 'default',
  supported: 'success',
  refuted: 'danger',
  inconclusive: 'warn',
};

function HypothesisCard({
  hyp,
  labLogs,
  onUpdate,
  onDelete,
}: {
  hyp: Hypothesis;
  labLogs: { id: string; title: string; ts: number }[];
  onUpdate: (id: string, patch: Partial<Pick<Hypothesis, 'status' | 'note' | 'logId'>>) => void;
  onDelete: (id: string) => void;
}) {
  const [note, setNote] = useState(hyp.note);
  const [confirm, setConfirm] = useState(false);
  const dirty = note !== hyp.note;
  const linked = labLogs.find((l) => l.id === hyp.logId);
  return (
    <article className="hyp-card">
      <div className="hyp-head">
        <div className="hyp-q">{hyp.question}</div>
        <Badge tone={STATUS_TONE[hyp.status]}>{STATUS_LABEL[hyp.status]}</Badge>
      </div>
      {hyp.prediction && (
        <div className="hyp-pred">
          <span>预测</span>
          {hyp.prediction}
        </div>
      )}
      <div className="hyp-meta">
        <span>{formatDateTime(hyp.createdAt)}</span>
        {linked ? <span>关联日志：{linked.title}</span> : <span>尚未关联实验日志</span>}
      </div>
      <div className="hyp-actions">
        {(['supported', 'refuted', 'inconclusive', 'open'] as HypothesisStatus[]).map((st) => (
          <button
            key={st}
            type="button"
            className={`chip-btn ${hyp.status === st ? 'active' : ''}`}
            onClick={() => onUpdate(hyp.id, { status: st })}
            disabled={hyp.status === st}
          >
            {st === 'open' ? '重新开放' : STATUS_LABEL[st]}
          </button>
        ))}
      </div>
      <textarea
        className="input textarea"
        rows={2}
        placeholder="写下你的验证说明：哪次实验、什么参数、结果是否支持预测……"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        onBlur={() => {
          if (dirty) onUpdate(hyp.id, { note });
        }}
        maxLength={600}
      />
      <div className="hyp-foot">
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          disabled={labLogs.length === 0 || labLogs[0].id === hyp.logId}
          onClick={() => labLogs[0] && onUpdate(hyp.id, { logId: labLogs[0].id, note })}
        >
          关联最新日志
        </button>
        {dirty && (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onUpdate(hyp.id, { note })}>
            保存结论
          </button>
        )}
        <button type="button" className="btn btn-ghost btn-sm danger-text" onClick={() => setConfirm(true)} aria-label="删除假设">
          <Trash2 size={14} /> 删除
        </button>
      </div>
      <ConfirmModal
        open={confirm}
        onClose={() => setConfirm(false)}
        title="删除这条假设？"
        description="删除后无法恢复；已经生成的实验日志会保留。"
        confirmLabel="删除假设"
        danger
        onConfirm={() => onDelete(hyp.id)}
      />
    </article>
  );
}

export function LogPanel({ open, onClose, lab }: { open: boolean; onClose: () => void; lab?: LabId }) {
  const { state, addHypothesis, updateHypothesis, removeHypothesis, toast } = useGame();
  const [tab, setTab] = useState<'logs' | 'hypotheses'>('logs');
  const [scope, setScope] = useState<'lab' | 'all'>(lab ? 'lab' : 'all');
  const [question, setQuestion] = useState('');
  const [prediction, setPrediction] = useState('');
  const [hypLab, setHypLab] = useState<LabId>(lab ?? 'math');
  const meta = lab ? LAB_BY_ID[lab] : null;

  useEffect(() => {
    if (open) {
      setTab('logs');
      setScope(lab ? 'lab' : 'all');
      setHypLab(lab ?? 'math');
    }
  }, [open, lab]);

  const logs = useMemo(
    () => (!lab || scope === 'all' ? state.progress.logs : state.progress.logs.filter((l) => l.lab === lab)),
    [state.progress.logs, lab, scope],
  );
  const hypotheses = useMemo(
    () => (lab ? state.progress.hypotheses.filter((h) => h.lab === lab) : state.progress.hypotheses),
    [state.progress.hypotheses, lab],
  );
  const labLogCount = lab ? state.progress.logs.filter((l) => l.lab === lab).length : state.progress.logs.length;

  const submitHypothesis = () => {
    if (!question.trim()) {
      toast('请先写下你想验证的猜想。', 'warn');
      return;
    }
    addHypothesis({ lab: lab ?? hypLab, question, prediction });
    setQuestion('');
    setPrediction('');
    toast('假设已加入假设板。运行实验后再回来标记支持或反驳。', 'success');
  };

  const exportLogs = () => {
    downloadTextFile(
      `idea-lab-logs-${lab ?? 'all'}-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify({ app: 'idea-lab', kind: 'logs', lab: lab ?? 'all', exportedAt: new Date().toISOString(), logs }, null, 2),
    );
    toast('实验日志已导出为 JSON 文件。', 'success');
  };

  return (
    <Modal open={open} onClose={onClose} size="lg" eyebrow={meta ? `${meta.number} · ${meta.name}` : '研究员档案 · 全部记录'} title="实验日志与假设板">
      <Tabs
        ariaLabel="日志面板"
        active={tab}
        onChange={(id) => setTab(id as 'logs' | 'hypotheses')}
        tabs={[
          { id: 'logs', label: `实验日志 ${labLogCount}` },
          { id: 'hypotheses', label: `假设板 ${hypotheses.length}` },
        ]}
      />
      {tab === 'logs' && (
        <div className="log-panel">
          <div className="log-toolbar">
            {lab && (
              <div className="segmented small">
                <button type="button" className={scope === 'lab' ? 'active' : ''} onClick={() => setScope('lab')}>
                  本实验室
                </button>
                <button type="button" className={scope === 'all' ? 'active' : ''} onClick={() => setScope('all')}>
                  全部日志
                </button>
              </div>
            )}
            {!lab && <span className="fine-print">全部实验室的日志（最多保留 300 条）</span>}
            <button type="button" className="btn btn-ghost btn-sm" onClick={exportLogs} disabled={logs.length === 0}>
              <Download size={15} /> 导出 JSON
            </button>
          </div>
          {logs.length === 0 ? (
            <EmptyState icon={<ScrollText size={24} />} title="还没有实验记录">
              每次点击“记录观察”或完成关键实验，都会在这里留下可重新读取的日志。
            </EmptyState>
          ) : (
            <div className="log-list">
              {logs.map((log) => {
                const lm = LAB_BY_ID[log.lab];
                return (
                  <article key={log.id} className="log-item">
                    <div className="log-top">
                      <Badge>{lm ? `${lm.number} ${lm.name}` : log.lab}</Badge>
                      <time>{formatDateTime(log.ts)}</time>
                    </div>
                    <h3>{log.title}</h3>
                    <p>{log.summary}</p>
                    {log.result && (
                      <div className="log-result">
                        <b>结果</b> {log.result}
                      </div>
                    )}
                    {log.params && Object.keys(log.params).length > 0 && (
                      <div className="log-params">
                        {Object.entries(log.params).map(([k, v]) => (
                          <span key={k}>
                            {k} = <b>{String(v)}</b>
                          </span>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
      {tab === 'hypotheses' && (
        <div className="hyp-panel">
          <div className="hyp-intro">
            <Lightbulb size={18} />
            <p>
              先提出可被检验的猜想，再去操作实验。实验结束后回到这里，标记它“得到支持”还是“被反驳”，并关联对应日志。这里没有扣分，只有更清楚的判断。
            </p>
          </div>
          <div className="hyp-form">
            {!lab && (
              <label className="field">
                <span>所属实验室</span>
                <select className="input select" value={hypLab} onChange={(e) => setHypLab(e.target.value as LabId)}>
                  {Object.values(LAB_BY_ID).map((m) => (
                    <option key={m.id} value={m.id}>{m.number} · {m.name}</option>
                  ))}
                </select>
              </label>
            )}
            <label className="field">
              <span>我的猜想 / 问题</span>
              <input
                className="input"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="例如：r 超过 3.57 后，初值的微小差异会被放大"
                maxLength={240}
                data-testid="hypothesis-question"
              />
            </label>
            <label className="field">
              <span>可检验的预测（可选）</span>
              <input
                className="input"
                value={prediction}
                onChange={(e) => setPrediction(e.target.value)}
                placeholder="例如：x0 增加 0.000000001，第 40 步后两条轨迹的差会超过 0.05"
                maxLength={300}
              />
            </label>
            <button type="button" className="btn btn-primary" onClick={submitHypothesis} data-testid="hypothesis-submit">
              <Plus size={16} /> 加入假设板
            </button>
          </div>
          {hypotheses.length === 0 ? (
            <EmptyState icon={<Lightbulb size={24} />} title="假设板还是空的">
              先写下一个可以被实验支持或反驳的猜想。
            </EmptyState>
          ) : (
            <div className="hyp-list">
              {hypotheses.map((h) => (
                <HypothesisCard
                  key={h.id}
                  hyp={h}
                  labLogs={state.progress.logs.filter((l) => l.lab === h.lab)}
                  onUpdate={updateHypothesis}
                  onDelete={removeHypothesis}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

export function LabFrame({
  lab,
  children,
  actions,
  subnav,
}: {
  lab: LabId;
  children: ReactNode;
  actions?: ReactNode;
  subnav?: ReactNode;
}) {
  const meta = LAB_BY_ID[lab];
  const { state, markLabVisited } = useGame();
  const [logsOpen, setLogsOpen] = useState(false);
  const labLogCount = state.progress.logs.filter((l) => l.lab === lab).length;

  useEffect(() => {
    markLabVisited(lab);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [lab, markLabVisited]);

  const style = {
    '--lab-accent': meta.accent,
    '--lab-soft': meta.accentSoft,
  } as CSSProperties;

  return (
    <div className={`lab-page lab-theme-${lab}`} style={style}>
      <div className="lab-topline">
        <Link to="/" className="back-link">
          <ArrowLeft size={16} /> 研究所大厅
        </Link>
        <span className="lab-access">
          <i className="live-dot" /> 全部开放 · 无需解锁
        </span>
      </div>
      <header className="lab-hero">
        <div className="lab-hero-mark" aria-hidden="true">
          <span>{meta.number}</span>
          <small>CHAMBER / {meta.number}</small>
        </div>
        <div className="lab-hero-text">
          <div className="eyebrow">{meta.en}</div>
          <h1>{meta.name}</h1>
          <p className="lab-tagline">{meta.tagline}</p>
          <p className="lab-desc">{meta.description}</p>
          <p className="lab-plain">
            <Sparkles size={14} />
            <span><b>一句话：</b>{meta.plain}</span>
          </p>
        </div>
        <div className="lab-hero-actions">
          {actions}
          <button type="button" className="btn btn-ghost" onClick={() => setLogsOpen(true)}>
            <BookOpenText size={16} />
            日志与假设
            {labLogCount > 0 && <span className="count-pill">{labLogCount}</span>}
          </button>
        </div>
      </header>
      <div className="lab-decor" aria-hidden="true" />
      {subnav}
      <div className="lab-content">{children}</div>
      <LogPanel open={logsOpen} onClose={() => setLogsOpen(false)} lab={lab} />
    </div>
  );
}

export default LabFrame;
