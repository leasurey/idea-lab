import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Blocks,
  CloudOff,
  Download,
  Flag,
  Globe2,
  Heart,
  LoaderCircle,
  Play,
  RefreshCw,
  Search,
  Share2,
  SlidersHorizontal,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { useGame } from '../core/store';
import type { ExperimentDef, ExperimentType } from '../core/creator/types';
import { curatedExperiments, experimentTypeLabel } from '../core/creator/templates';
import {
  RemoteExperiment,
  buildShareUrl,
  checkApi,
  encodeExperimentPayload,
  favoriteRemote,
  fetchPublicExperiments,
  reportRemote,
} from '../core/share';
import { formatDate } from '../core/format';
import { Badge, EmptyState, Tabs } from '../components/ui';
import { Modal } from '../components/Modal';
import { sfx } from '../core/audio';

type GTab = 'all' | 'curated' | 'community' | 'local' | 'favorites';
type GSort = 'new' | 'popular';

interface GalleryItem {
  key: string;
  source: 'curated' | 'remote' | 'local';
  remoteId?: string;
  def?: ExperimentDef;
  title: string;
  summary: string;
  author: string;
  type: ExperimentType;
  tags: string[];
  createdAt: string;
  favorites: number;
  runs: number;
}

const REPORT_REASONS = ['不当内容', '抄袭或冒用', '恶意或误导性内容', '其他'];

function fromRemote(r: RemoteExperiment): GalleryItem {
  return {
    key: `remote:${r.id}`,
    source: 'remote',
    remoteId: r.id,
    title: r.title,
    summary: r.summary,
    author: r.author,
    type: r.type,
    tags: r.tags,
    createdAt: r.createdAt,
    favorites: r.favorites,
    runs: r.runs,
  };
}

export default function Gallery() {
  const { state, toggleFavorite, toast } = useGame();
  const navigate = useNavigate();
  const [tab, setTab] = useState<GTab>('all');
  const [sort, setSort] = useState<GSort>('new');
  const [typeFilter, setTypeFilter] = useState<'all' | ExperimentType>('all');
  const [query, setQuery] = useState('');
  const [remote, setRemote] = useState<RemoteExperiment[]>([]);
  const [online, setOnline] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [favOverride, setFavOverride] = useState<Record<string, number>>({});
  const [reportItem, setReportItem] = useState<GalleryItem | null>(null);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportDetail, setReportDetail] = useState('');
  const [reportBusy, setReportBusy] = useState(false);
  const [reportError, setReportError] = useState('');

  const curated = useMemo(
    () =>
      curatedExperiments().map<GalleryItem>((d) => ({
        key: `curated:${d.id}`,
        source: 'curated',
        def: d,
        title: d.title,
        summary: d.summary,
        author: d.author,
        type: d.type,
        tags: d.tags,
        createdAt: d.createdAt ?? '2026-09-01T00:00:00.000Z',
        favorites: d.favorites,
        runs: d.runs,
      })),
    [],
  );

  const localPublished = useMemo(
    () =>
      state.progress.customExperiments
        .filter((e) => e.published && !e.remoteId)
        .map<GalleryItem>((e) => ({
          key: `local:${e.id}`,
          source: 'local',
          def: e,
          title: e.title,
          summary: e.summary,
          author: e.author,
          type: e.type,
          tags: e.tags,
          createdAt: e.createdAt ?? new Date().toISOString(),
          favorites: 0,
          runs: 0,
        })),
    [state.progress.customExperiments],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const ok = await checkApi(true);
    setOnline(ok);
    if (!ok) {
      setRemote([]);
      setLoading(false);
      return;
    }
    try {
      const list = await fetchPublicExperiments('new');
      setRemote(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : '社区实验加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const remoteItems = useMemo(() => remote.map(fromRemote), [remote]);

  const allItems = useMemo(() => {
    const seen = new Set<string>();
    return [...remoteItems, ...curated, ...localPublished].filter((item) => {
      if (seen.has(item.key)) return false;
      seen.add(item.key);
      return true;
    });
  }, [remoteItems, curated, localPublished]);

  const favoriteIds = state.progress.favoriteIds;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = allItems.filter((item) => {
      if (tab === 'curated' && item.source !== 'curated') return false;
      if (tab === 'community' && item.source !== 'remote') return false;
      if (tab === 'local' && item.source !== 'local') return false;
      if (tab === 'favorites' && !favoriteIds.includes(item.key)) return false;
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (q) {
        const hay = `${item.title} ${item.summary} ${item.author} ${item.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    list = [...list].sort((a, b) => {
      if (sort === 'popular') {
        const fa = a.favorites + (favOverride[a.key] ?? 0);
        const fb = b.favorites + (favOverride[b.key] ?? 0);
        return fb - fa || b.runs - a.runs;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    return list;
  }, [allItems, tab, typeFilter, query, sort, favoriteIds, favOverride]);

  const tabs = [
    { id: 'all', label: '全部', badge: allItems.length },
    { id: 'curated', label: '官方策展', badge: curated.length },
    { id: 'community', label: '社区公开', badge: remoteItems.length },
    { id: 'local', label: '本机发布', badge: localPublished.length },
    { id: 'favorites', label: '我的收藏', badge: favoriteIds.filter((k) => allItems.some((i) => i.key === k)).length },
  ];

  const isFavorite = (item: GalleryItem) => favoriteIds.includes(item.key);

  const onToggleFavorite = async (item: GalleryItem) => {
    const on = !isFavorite(item);
    toggleFavorite(item.key);
    sfx('toggle');
    if (item.source === 'remote' && item.remoteId) {
      try {
        const res = await favoriteRemote(item.remoteId, state.profile.id, on);
        setRemote((prev) => prev.map((r) => (r.id === item.remoteId ? { ...r, favorites: res.favorites } : r)));
        setFavOverride((prev) => ({ ...prev, [item.key]: 0 }));
      } catch {
        setFavOverride((prev) => ({ ...prev, [item.key]: (prev[item.key] ?? 0) + (on ? 1 : -1) }));
        toast('收藏已在本地记录，但暂时无法同步到分享服务。', 'warn');
      }
    }
  };

  const favoriteCount = (item: GalleryItem) =>
    item.source === 'remote'
      ? Math.max(0, item.favorites + (favOverride[item.key] ?? 0))
      : item.favorites + (isFavorite(item) ? 1 : 0);

  const shareItem = async (item: GalleryItem) => {
    const url = item.source === 'remote' && item.remoteId ? buildShareUrl(null, item.remoteId) : item.def ? buildShareUrl(item.def) : '';
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      toast(item.source === 'remote' ? '已复制实验链接（通过分享服务访问）。' : '已复制分享链接（实验配置编码在链接中）。', 'success');
    } catch {
      toast('浏览器未允许自动复制，请到实验运行页手动复制链接。', 'warn');
    }
  };

  const runItem = (item: GalleryItem) => {
    if (item.source === 'remote' && item.remoteId) {
      navigate(`/play?id=${encodeURIComponent(item.remoteId)}`);
    } else if (item.def) {
      navigate(`/play?d=${encodeExperimentPayload(item.def)}${item.source === 'local' ? '&local=1' : ''}`);
    }
  };

  const openReport = (item: GalleryItem) => {
    setReportItem(item);
    setReportReason(REPORT_REASONS[0]);
    setReportDetail('');
    setReportError('');
  };

  const submitReport = async () => {
    if (!reportItem?.remoteId || reportBusy) return;
    setReportBusy(true);
    setReportError('');
    try {
      const res = await reportRemote(reportItem.remoteId, reportReason, reportDetail, state.profile.id);
      if (res.hidden) {
        setRemote((prev) => prev.filter((r) => r.id !== reportItem.remoteId));
        toast('举报已提交。该作品收到多次举报，已自动隐藏并等待管理员审核。', 'success');
      } else {
        toast(`举报已提交（当前累计 ${res.reports} 次）。管理员会在审核页处理。`, 'success');
      }
      setReportItem(null);
    } catch (e) {
      setReportError(e instanceof Error ? e.message : '举报提交失败');
    } finally {
      setReportBusy(false);
    }
  };

  const visibleCount = filtered.length;
  const apiNotice = online === null ? '正在检测分享服务…' : online ? '社区服务在线：社区公开实验来自分享服务，审核与举报即时生效。' : '当前未连接分享服务：仅展示官方策展实验、本机发布作品与你的本地收藏。';

  return (
    <div className="gallery-page">
      <header className="gallery-header">
        <div>
          <div className="eyebrow">EXPERIMENT GALLERY · 公共实验广场</div>
          <h1>看看别人怎样把问题变成实验</h1>
          <p>官方策展的三套规则引擎示例、社区研究员发布的原创实验，以及你在本机发布的分享作品。每个实验都只包含声明式配置，由安全规则引擎运行。</p>
        </div>
        <div className="gallery-header-actions">
          <button type="button" className="btn btn-primary" onClick={() => navigate('/lab/workshop')} data-testid="gallery-create">
            <Blocks size={16} /> 创作我的实验
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => void load()} disabled={loading} data-testid="gallery-refresh">
            {loading ? <LoaderCircle size={16} className="spin" /> : <RefreshCw size={16} />} 刷新社区
          </button>
        </div>
      </header>

      <div className={`gallery-status ${online ? 'online' : online === false ? 'offline' : ''}`} data-testid="gallery-status" data-online={online === null ? 'checking' : online ? 'true' : 'false'}>
        {online ? <Globe2 size={16} /> : online === false ? <CloudOff size={16} /> : <LoaderCircle size={16} className="spin" />}
        <span>{apiNotice}</span>
        {online === false && <span className="gallery-status-tag"><WifiOff size={13} /> 静态部署模式 · 链接分享</span>}
      </div>

      <div className="gallery-controls panel">
        <div className="gallery-search">
          <Search size={17} />
          <input className="input" placeholder="搜索标题、作者、简介或标签…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="搜索实验" data-testid="gallery-search" />
        </div>
        <label className="field inline-field compact-field">
          <span><SlidersHorizontal size={14} /> 类型</span>
          <select className="input select input-sm" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as 'all' | ExperimentType)}>
            <option value="all">全部类型</option>
            <option value="dynamic">动力学模型</option>
            <option value="logic">逻辑规则</option>
            <option value="data">数据流</option>
          </select>
        </label>
        <div className="segmented small" role="group" aria-label="排序方式">
          <button type="button" className={sort === 'new' ? 'active' : ''} onClick={() => setSort('new')} data-testid="gallery-sort-new">最新</button>
          <button type="button" className={sort === 'popular' ? 'active' : ''} onClick={() => setSort('popular')} data-testid="gallery-sort-popular">最受欢迎</button>
        </div>
      </div>

      <Tabs tabs={tabs} active={tab} onChange={(id) => setTab(id as GTab)} ariaLabel="实验分类" className="gallery-tabs" />

      {error && (
        <div className="inline-error" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()}>重试</button>
        </div>
      )}

      {loading && online !== false ? (
        <div className="gallery-grid" aria-busy="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="panel gallery-card skeleton">
              <span className="skeleton-line w40" />
              <span className="skeleton-line w80" />
              <span className="skeleton-line w100" />
              <span className="skeleton-line w60" />
            </div>
          ))}
        </div>
      ) : visibleCount === 0 ? (
        <EmptyState icon={<Sparkles size={26} />} title={tab === 'favorites' ? '还没有收藏' : tab === 'community' && online === false ? '社区实验需要分享服务' : '没有符合条件的实验'}>
          {tab === 'favorites'
            ? '点击实验卡片右下角的心形按钮，把想反复研究的实验收藏在这里。'
            : tab === 'community' && online === false
              ? '当前是纯静态部署，没有社区后端。你仍然可以运行官方策展与本机发布作品，也可以通过链接分享自己的实验；如需公共广场、收藏同步与举报审核，请启动本地服务器或部署后端。'
              : '换个关键词、类型或分类试试，或者自己创作一份实验。'}
          <div className="btn-row center">
            {tab === 'community' && online === false ? (
              <button type="button" className="btn btn-ghost" onClick={() => setTab('all')}>查看官方策展</button>
            ) : (
              <button type="button" className="btn btn-ghost" onClick={() => { setQuery(''); setTypeFilter('all'); setTab('all'); }}>清除筛选</button>
            )}
            <button type="button" className="btn btn-primary" onClick={() => navigate('/lab/workshop')}>去创作实验</button>
          </div>
        </EmptyState>
      ) : (
        <div className="gallery-grid">
          {filtered.map((item) => (
            <article key={item.key} className={`panel gallery-card source-${item.source}`} data-testid={`gallery-item-${item.key}`}>
              <div className="gallery-card-top">
                <div className="gallery-card-badges">
                  <Badge tone={item.source === 'curated' ? 'accent' : item.source === 'remote' ? 'success' : 'amber'}>
                    {item.source === 'curated' ? '官方策展' : item.source === 'remote' ? '社区公开' : '本机发布 · 链接分享'}
                  </Badge>
                  <Badge>{experimentTypeLabel[item.type]}</Badge>
                </div>
                <button
                  type="button"
                  className={`fav-btn ${isFavorite(item) ? 'active' : ''}`}
                  onClick={() => void onToggleFavorite(item)}
                  aria-label={isFavorite(item) ? '取消收藏' : '收藏实验'}
                  aria-pressed={isFavorite(item)}
                  data-testid={`favorite-${item.key}`}
                >
                  <Heart size={16} fill={isFavorite(item) ? 'currentColor' : 'none'} /> {favoriteCount(item)}
                </button>
              </div>
              <h3>{item.title}</h3>
              <p>{item.summary}</p>
              <div className="gallery-tags">
                {item.tags.slice(0, 4).map((t) => <span key={t}>#{t}</span>)}
              </div>
              <div className="gallery-card-meta">
                <span>{item.author}</span>
                <span>{formatDate(new Date(item.createdAt).getTime())}</span>
                <span>{item.runs} 次运行</span>
              </div>
              <div className="gallery-card-actions">
                <button type="button" className="btn btn-primary btn-sm" onClick={() => runItem(item)} data-testid={`run-${item.key}`}>
                  <Play size={14} /> 运行实验
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => void shareItem(item)} title="复制分享链接">
                  <Share2 size={14} /> 分享
                </button>
                {item.source === 'remote' && item.remoteId && (
                  <button type="button" className="btn btn-ghost btn-sm danger-text" onClick={() => openReport(item)} data-testid={`report-${item.key}`}>
                    <Flag size={14} /> 举报
                  </button>
                )}
                {item.source === 'remote' && (
                  <span className="gallery-remote-hint" title="实验定义由分享服务保存">
                    <Globe2 size={13} /> 同步
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <section className="gallery-foot panel">
        <div>
          <div className="eyebrow">PUBLIC SHARING & MODERATION</div>
          <h3>公开分享怎样工作？</h3>
          <p>分享服务在线时，发布的实验会进入「社区公开」；其他研究员可以运行、收藏、举报。每份作品有独立编辑凭据，只有发布者能更新或撤回；累计 3 次不同访问者举报后会自动隐藏，等待管理员在内容管理页审核。未连接分享服务时，作品以链接形式分享，配置编码在链接的 <code>#/play?d=…</code> 中，同时显示在「本机发布」。</p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/lab/workshop')}>
          <Download size={15} /> 打开创作工坊
        </button>
      </section>

      <Modal
        open={Boolean(reportItem)}
        onClose={() => { if (!reportBusy) setReportItem(null); }}
        size="md"
        eyebrow="REPORT CONTENT"
        title="举报社区实验"
        testId="report-modal"
      >
        {reportItem && (
          <div className="report-form">
            <div className="callout callout-warn">
              <b><AlertTriangle size={14} /> {reportItem.title}</b>
              <span>作者：{reportItem.author}。举报会提交给分享服务与管理员审核；恶意或重复举报可能被忽略。</span>
            </div>
            <label className="field">
              <span>举报原因</span>
              <select className="input select" value={reportReason} onChange={(e) => setReportReason(e.target.value)} data-testid="report-reason">
                {REPORT_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </label>
            <label className="field">
              <span>补充说明（选填，最多 300 字）</span>
              <textarea className="input textarea" rows={4} maxLength={300} value={reportDetail} onChange={(e) => setReportDetail(e.target.value)} placeholder="请描述你遇到的问题，例如标题与内容不符、误导性描述或不当内容。" data-testid="report-detail" />
            </label>
            {reportError && <div className="inline-error" role="alert">{reportError}</div>}
            <div className="btn-row">
              <button type="button" className="btn btn-primary" onClick={() => void submitReport()} disabled={reportBusy} data-testid="report-submit">
                {reportBusy ? <LoaderCircle size={15} className="spin" /> : <Flag size={15} />} 提交举报
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setReportItem(null)} disabled={reportBusy}>取消</button>
              <span className="fine-print">同一访问者对同一实验只计一次有效举报。</span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
