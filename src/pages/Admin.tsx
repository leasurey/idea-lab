import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CloudOff,
  Eye,
  EyeOff,
  FileJson,
  Flag,
  KeyRound,
  LoaderCircle,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useGame } from '../core/store';
import {
  AdminReport,
  RemoteExperiment,
  ShareError,
  adminDelete,
  adminList,
  adminSetStatus,
} from '../core/share';
import { formatDateTime } from '../core/format';
import { Badge, EmptyState, StatBlock, Tabs } from '../components/ui';
import { ConfirmModal, Modal } from '../components/Modal';

const TOKEN_KEY = 'idea-lab-admin-token';
const STATUS_LABEL: Record<string, { label: string; tone: 'success' | 'warn' | 'danger' | 'default' }> = {
  visible: { label: '公开中', tone: 'success' },
  hidden: { label: '已隐藏', tone: 'warn' },
  removed: { label: '已移除', tone: 'danger' },
};

export default function Admin() {
  const navigate = useNavigate();
  const { toast } = useGame();
  const [tokenInput, setTokenInput] = useState('');
  const [token, setToken] = useState('');
  const [experiments, setExperiments] = useState<RemoteExperiment[]>([]);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'experiments' | 'reports'>('experiments');
  const [statusFilter, setStatusFilter] = useState<'all' | 'visible' | 'hidden' | 'removed'>('all');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RemoteExperiment | null>(null);
  const [viewTarget, setViewTarget] = useState<RemoteExperiment | null>(null);

  const load = useCallback(async (tk: string, quiet = false) => {
    if (!quiet) setLoading(true);
    setError('');
    try {
      const data = await adminList(tk);
      setExperiments(data.experiments);
      setReports(data.reports);
      return true;
    } catch (e) {
      if (e instanceof ShareError) {
        if (e.status === 401 || e.status === 403) {
          setError('管理令牌无效或未配置。请检查输入，或确认服务端已设置 ADMIN_TOKEN。');
          sessionStorage.removeItem(TOKEN_KEY);
          setToken('');
        } else if (e.status === 503) {
          setError('分享服务已启动，但服务端尚未配置管理员令牌（ADMIN_TOKEN），审核功能已安全关闭。请参考部署文档设置环境变量后重启服务。');
        } else {
          setError(e.message);
        }
      } else {
        setError('分享服务未连接。审核台仅在运行 Node 分享服务时可用；纯静态部署没有服务器端数据可审核。');
      }
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const saved = sessionStorage.getItem(TOKEN_KEY);
    if (saved) {
      setToken(saved);
      void load(saved);
    }
  }, [load]);

  const login = async () => {
    const tk = tokenInput.trim();
    if (!tk) {
      setError('请输入管理员令牌。');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await adminList(tk);
      setExperiments(data.experiments);
      setReports(data.reports);
      setToken(tk);
      sessionStorage.setItem(TOKEN_KEY, tk);
      setTokenInput('');
      toast('已进入内容审核台。', 'success');
    } catch (e) {
      if (e instanceof ShareError) {
        if (e.status === 503) setError('分享服务尚未配置管理员令牌（ADMIN_TOKEN），审核功能已安全关闭。');
        else if (e.status === 401 || e.status === 403) setError('管理令牌不正确。');
        else setError(e.message);
      } else {
        setError('无法连接分享服务，请确认后端已启动（npm start）。');
      }
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    sessionStorage.removeItem(TOKEN_KEY);
    setToken('');
    setExperiments([]);
    setReports([]);
    setError('');
    setQuery('');
    setTab('experiments');
  };

  const refresh = async () => {
    if (!token) return;
    await load(token, true);
  };

  const changeStatus = async (exp: RemoteExperiment, status: 'visible' | 'hidden' | 'removed') => {
    if (busyId) return;
    setBusyId(exp.id);
    try {
      await adminSetStatus(token, exp.id, status);
      toast(`「${exp.title}」已${status === 'visible' ? '恢复显示' : status === 'hidden' ? '隐藏' : '标记移除'}。`, 'success');
      await load(token, true);
    } catch (e) {
      toast(e instanceof Error ? e.message : '操作失败', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const removeExperiment = async (exp: RemoteExperiment) => {
    if (busyId) return;
    setBusyId(exp.id);
    try {
      await adminDelete(token, exp.id);
      toast(`「${exp.title}」已从分享服务永久移除。`, 'success');
      await load(token, true);
    } catch (e) {
      toast(e instanceof Error ? e.message : '删除失败', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const reportCount = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of reports) map[r.experimentId] = (map[r.experimentId] ?? 0) + 1;
    return map;
  }, [reports]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return experiments
      .filter((e) => statusFilter === 'all' || e.status === statusFilter)
      .filter((e) => !q || `${e.title} ${e.author} ${e.summary}`.toLowerCase().includes(q))
      .sort((a, b) => {
        if (a.status === 'hidden' && b.status !== 'hidden') return -1;
        if (b.status === 'hidden' && a.status !== 'hidden') return 1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [experiments, statusFilter, query]);

  const counts = useMemo(
    () => ({
      total: experiments.length,
      visible: experiments.filter((e) => e.status === 'visible').length,
      hidden: experiments.filter((e) => e.status === 'hidden').length,
      removed: experiments.filter((e) => e.status === 'removed').length,
    }),
    [experiments],
  );

  const hiddenReports = reports.filter((r) => experiments.find((e) => e.id === r.experimentId)?.status === 'hidden').length;

  return (
    <div className="admin-page">
      <header className="admin-header">
        <div>
          <div className="eyebrow">MODERATION CONSOLE · 内容管理</div>
          <h1>分享内容审核台</h1>
          <p>查看社区公开实验、处理用户举报、隐藏违规作品或恢复误判内容。审核台只读取分享服务中公开的作品与举报记录，不会访问任何人的本地存档。</p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/gallery')}>
          <ArrowLeft size={15} /> 返回实验广场
        </button>
      </header>

      {!token ? (
        <div className="admin-login-grid">
          <section className="panel admin-login">
            <div className="admin-login-icon"><ShieldCheck size={26} /></div>
            <h2>输入管理员令牌</h2>
            <p>令牌由服务端环境变量 <code>ADMIN_TOKEN</code> 设置，只保存在当前标签页的 sessionStorage 中，关闭标签页即失效。不要把令牌写进前端代码、截图或分享链接。</p>
            <label className="field">
              <span>管理员令牌</span>
              <input
                className="input input-mono"
                type="password"
                autoComplete="off"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void login();
                }}
                placeholder="输入 ADMIN_TOKEN"
                data-testid="admin-token-input"
              />
            </label>
            {error && (
              <div className={`inline-error ${error.includes('未连接') || error.includes('未配置') ? 'soft' : ''}`} role="alert">
                {error.includes('未连接') ? <CloudOff size={15} /> : <AlertTriangle size={15} />} <span>{error}</span>
              </div>
            )}
            <div className="btn-row">
              <button type="button" className="btn btn-primary" onClick={() => void login()} disabled={loading} data-testid="admin-login">
                {loading ? <LoaderCircle size={16} className="spin" /> : <KeyRound size={16} />} 进入审核台
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => navigate('/gallery')}>返回广场</button>
            </div>
          </section>
          <section className="panel admin-help">
            <h3>审核台如何工作</h3>
            <ul className="doc-list">
              <li><b>需要分享服务：</b>审核台依赖 Node 分享服务（默认 <code>http://127.0.0.1:8787</code>）。纯静态部署（例如 GitHub Pages）没有服务端数据库，因此没有可审核的社区作品。</li>
              <li><b>管理员令牌：</b>服务端启动时通过环境变量 <code>ADMIN_TOKEN</code> 指定。未配置时管理接口返回 503，审核功能默认关闭而不是使用弱密码。</li>
              <li><b>举报自动隐藏：</b>同一社区实验收到 3 个不同访问者举报后自动转为隐藏，等待管理员复核；管理员也可以主动隐藏或恢复。</li>
              <li><b>删除不可恢复：</b>“永久移除”会从分享服务数据库中删除实验定义、收藏与举报记录，原分享链接立即失效。</li>
              <li><b>本地草稿：</b>审核台看不到任何人的浏览器存档、创作草稿或未发布内容。</li>
            </ul>
            <div className="callout">
              <b><ShieldCheck size={14} /> 审核范围</b>
              <span>审核只能处理通过分享服务公开的作品。通过链接离线分享（<code>#/play?d=…</code>）的实验不经过服务器，无法被审核台下架。</span>
            </div>
          </section>
        </div>
      ) : (
        <>
          <div className="admin-bar panel">
            <div className="admin-bar-info">
              <ShieldCheck size={18} />
              <span>已登录审核台 · 当前数据来自分享服务</span>
            </div>
            <div className="btn-row">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void refresh()} disabled={loading} data-testid="admin-refresh">
                {loading ? <LoaderCircle size={15} className="spin" /> : <RefreshCw size={15} />} 刷新
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={logout} data-testid="admin-logout">退出审核台</button>
            </div>
          </div>

          {error && (
            <div className="inline-error" role="alert">
              <AlertTriangle size={15} /> <span>{error}</span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void refresh()}>重试</button>
            </div>
          )}

          <div className="stat-grid compact admin-stats">
            <StatBlock label="社区实验总数" value={counts.total} hint="包含隐藏与已移除" />
            <StatBlock label="公开中" value={counts.visible} hint="可在实验广场访问" />
            <StatBlock label="已隐藏" value={counts.hidden} hint={`其中 ${hiddenReports} 条关联举报来自自动/手动隐藏`} />
            <StatBlock label="举报总数" value={reports.length} hint="同一访问者重复举报只计一次" />
          </div>

          <Tabs
            tabs={[
              { id: 'experiments', label: '实验列表', badge: experiments.length },
              { id: 'reports', label: '举报记录', badge: reports.length },
            ]}
            active={tab}
            onChange={(id) => setTab(id as 'experiments' | 'reports')}
            ariaLabel="审核台分页"
            className="admin-tabs"
          />

          {tab === 'experiments' && (
            <section className="admin-section">
              <div className="admin-filters panel">
                <div className="gallery-search">
                  <Search size={16} />
                  <input className="input input-sm" placeholder="搜索标题、作者或简介…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="搜索实验" data-testid="admin-search" />
                </div>
                <div className="segmented small" role="group" aria-label="按状态筛选">
                  {(
                    [
                      ['all', `全部 ${counts.total}`],
                      ['visible', `公开中 ${counts.visible}`],
                      ['hidden', `已隐藏 ${counts.hidden}`],
                      ['removed', `已移除 ${counts.removed}`],
                    ] as const
                  ).map(([id, label]) => (
                    <button key={id} type="button" className={statusFilter === id ? 'active' : ''} onClick={() => setStatusFilter(id)} data-testid={`admin-filter-${id}`}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {loading && experiments.length === 0 ? (
                <div className="panel play-state"><LoaderCircle size={26} className="spin" /><p>正在读取社区数据…</p></div>
              ) : filtered.length === 0 ? (
                <EmptyState icon={<ShieldCheck size={26} />} title={experiments.length === 0 ? '还没有社区实验' : '没有符合条件的作品'}>
                  {experiments.length === 0 ? '当研究员在创作工坊发布公开实验后，它们会出现在这里等待审核。' : '调整筛选条件或搜索关键词。'}
                </EmptyState>
              ) : (
                <div className="admin-list">
                  {filtered.map((exp) => {
                    const st = STATUS_LABEL[exp.status] ?? STATUS_LABEL.visible;
                    const rc = reportCount[exp.id] ?? 0;
                    return (
                      <article key={exp.id} className="panel admin-card" data-testid={`admin-exp-${exp.id}`}>
                        <div className="admin-card-main">
                          <div className="admin-card-badges">
                            <Badge tone={st.tone}>{st.label}</Badge>
                            <Badge>{exp.type === 'dynamic' ? '动力学模型' : exp.type === 'logic' ? '逻辑规则' : '数据流'}</Badge>
                            {rc > 0 && <Badge tone={exp.status === 'hidden' ? 'danger' : 'amber'}><Flag size={12} /> {rc} 次举报</Badge>}
                            <code className="admin-id">{exp.id}</code>
                          </div>
                          <h3>{exp.title}</h3>
                          <p>{exp.summary}</p>
                          <div className="admin-card-meta">
                            <span>作者：{exp.author}</span>
                            <span>发布于 {formatDateTime(new Date(exp.createdAt).getTime())}</span>
                            <span>更新于 {formatDateTime(new Date(exp.updatedAt).getTime())}</span>
                            <span>{exp.favorites} 收藏 · {exp.runs} 次运行</span>
                            {exp.tags.length > 0 && <span>标签：{exp.tags.map((t) => `#${t}`).join(' ')}</span>}
                          </div>
                        </div>
                        <div className="admin-card-actions">
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setViewTarget(exp)}>
                            <FileJson size={14} /> 查看定义
                          </button>
                          {exp.status === 'visible' ? (
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void changeStatus(exp, 'hidden')} disabled={busyId === exp.id} data-testid={`admin-hide-${exp.id}`}>
                              <EyeOff size={14} /> 隐藏
                            </button>
                          ) : (
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void changeStatus(exp, 'visible')} disabled={busyId === exp.id} data-testid={`admin-restore-${exp.id}`}>
                              <Eye size={14} /> 恢复显示
                            </button>
                          )}
                          <button type="button" className="btn btn-ghost btn-sm danger-text" onClick={() => setDeleteTarget(exp)} disabled={busyId === exp.id} data-testid={`admin-delete-${exp.id}`}>
                            <Trash2 size={14} /> 永久移除
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {tab === 'reports' && (
            <section className="admin-section">
              {loading && reports.length === 0 ? (
                <div className="panel play-state"><LoaderCircle size={26} className="spin" /><p>正在读取举报记录…</p></div>
              ) : reports.length === 0 ? (
                <EmptyState icon={<Flag size={26} />} title="暂无举报记录">社区作品收到举报后会列在这里。累计 3 个不同访问者的举报会自动隐藏作品。</EmptyState>
              ) : (
                <div className="admin-report-list">
                  {reports.map((r) => {
                    const exp = experiments.find((e) => e.id === r.experimentId);
                    const st = exp ? STATUS_LABEL[exp.status] ?? STATUS_LABEL.visible : null;
                    return (
                      <article key={r.id} className={`panel admin-report-card ${exp?.status === 'hidden' ? 'is-hidden' : ''}`} data-testid={`admin-report-${r.id}`}>
                        <div className="admin-report-head">
                          <div>
                            <Badge tone="danger"><Flag size={12} /> {r.reason}</Badge>
                            {st && <Badge tone={st.tone}>{st.label}</Badge>}
                            <span className="fine-print">举报于 {formatDateTime(new Date(r.createdAt).getTime())} · 访问者 {r.reporter.slice(0, 8)}</span>
                          </div>
                          <div className="admin-report-actions">
                            {exp && exp.status === 'visible' && (
                              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void changeStatus(exp, 'hidden')} disabled={busyId === exp.id}>
                                <EyeOff size={14} /> 隐藏作品
                              </button>
                            )}
                            {exp && exp.status !== 'visible' && (
                              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void changeStatus(exp, 'visible')} disabled={busyId === exp.id}>
                                <RotateCcw size={14} /> 恢复显示
                              </button>
                            )}
                            {exp && (
                              <button type="button" className="btn btn-ghost btn-sm danger-text" onClick={() => setDeleteTarget(exp)} disabled={busyId === exp.id}>
                                <Trash2 size={14} /> 永久移除
                              </button>
                            )}
                          </div>
                        </div>
                        <h3>{r.experimentTitle || exp?.title || '（实验已删除）'}</h3>
                        <p className="admin-report-detail">{r.detail || '（举报者未填写补充说明）'}</p>
                        <div className="admin-report-foot">
                          <span>实验 ID：<code>{r.experimentId}</code></span>
                          {r.status && <span>记录状态：{r.status === 'open' ? '待处理' : r.status === 'resolved' ? '已处理' : r.status}</span>}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={deleteTarget ? `永久移除「${deleteTarget.title}」？` : ''}
        description="这会从分享服务中删除实验定义、收藏与关联举报，原分享链接会立即失效。此操作不可恢复。如果你只是暂时不想公开，可以先选择“隐藏”。"
        confirmLabel="永久移除"
        danger
        onConfirm={() => {
          if (deleteTarget) void removeExperiment(deleteTarget);
        }}
      />

      <Modal open={Boolean(viewTarget)} onClose={() => setViewTarget(null)} size="lg" eyebrow="EXPERIMENT DEFINITION · READ ONLY" title={viewTarget?.title} testId="admin-view-modal">
        {viewTarget && (
          <div className="admin-view">
            <div className="admin-view-meta">
              <Badge>schema: {viewTarget.definition.schema}</Badge>
              <Badge>version: {viewTarget.definition.version}</Badge>
              <Badge>{viewTarget.definition.variables.length} 个变量</Badge>
              <Badge>{viewTarget.definition.blocks.length} 个模块</Badge>
              <Badge>定义版本 {viewTarget.definitionVersion ?? 1}</Badge>
            </div>
            <p className="fine-print">下方是服务端保存的声明式实验定义。它只包含数据，不含可执行代码；审核时可检查标题、简介与模块逻辑是否与实际内容相符。</p>
            <pre className="admin-json">{JSON.stringify(viewTarget.definition, null, 2)}</pre>
          </div>
        )}
      </Modal>
    </div>
  );
}
