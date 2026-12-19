import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Blocks,
  CalendarDays,
  CloudOff,
  Flag,
  Globe2,
  Heart,
  Link2,
  LoaderCircle,
  Play,
  Share2,
  Sparkles,
  UserRound,
  WifiOff,
} from 'lucide-react';
import { ExperimentRunner } from '../components/ExperimentRunner';
import { Modal } from '../components/Modal';
import { Badge } from '../components/ui';
import { useGame } from '../core/store';
import type { ExperimentDef } from '../core/creator/types';
import { experimentTypeLabel } from '../core/creator/templates';
import {
  RemoteExperiment,
  ShareError,
  buildShareUrl,
  decodeExperimentPayload,
  favoriteRemote,
  fetchRemoteExperiment,
  recordRemoteRun,
  reportRemote,
} from '../core/share';
import { formatDateTime } from '../core/format';
import { sfx } from '../core/audio';

type Source = 'link' | 'remote' | 'local';

const REPORT_REASONS = ['不当内容', '抄袭或冒用', '恶意或误导性内容', '其他'];

export default function PlayPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { state, toggleFavorite, toast } = useGame();
  const payload = params.get('d');
  const remoteId = params.get('id');
  const isLocalFlag = params.get('local') === '1';

  const [def, setDef] = useState<ExperimentDef | null>(null);
  const [remote, setRemote] = useState<RemoteExperiment | null>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [favCount, setFavCount] = useState(0);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportDetail, setReportDetail] = useState('');
  const [reportBusy, setReportBusy] = useState(false);
  const [reportError, setReportError] = useState('');
  const [reported, setReported] = useState(false);
  const countedRef = useRef<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const loadRemote = useCallback(async (id: string) => {
    try {
      const r = await fetchRemoteExperiment(id);
      setRemote(r);
      setDef(r.definition);
      setSource('remote');
      setFavCount(r.favorites);
      setError('');
      setLoading(false);
      return r;
    } catch (e) {
      setDef(null);
      setRemote(null);
      setSource(null);
      if (e instanceof ShareError) {
        if (e.status === 404) setError('这份实验不存在，或者已被发布者撤回、被管理员下架。');
        else setError(e.message || '分享服务暂时不可用，请稍后再试。');
      } else {
        setError('分享服务暂时不可用，请稍后再试。');
      }
      setLoading(false);
      return null;
    }
  }, []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    setReported(false);

    if (payload) {
      try {
        const decoded = decodeExperimentPayload(payload);
        if (!alive) return;
        setDef(decoded);
        setRemote(null);
        setSource(isLocalFlag ? 'local' : 'link');
        setFavCount(0);
      } catch (e) {
        if (!alive) return;
        setError(e instanceof Error ? `分享链接无法载入：${e.message}` : '分享链接无法载入。');
      } finally {
        if (alive) setLoading(false);
      }
      return () => {
        alive = false;
      };
    }

    if (remoteId) {
      void loadRemote(remoteId).then((r) => {
        if (alive && r && countedRef.current !== r.id) {
          countedRef.current = r.id;
          void recordRemoteRun(r.id);
        }
      });
      return () => {
        alive = false;
      };
    }

    setError('这个页面需要一份实验。请从实验广场选择实验，或打开创作工坊发布并分享你的实验。');
    setLoading(false);
    return () => {
      alive = false;
    };
  }, [payload, remoteId, isLocalFlag, loadRemote, reloadTick]);

  const favKey = source === 'remote' && remoteId ? `remote:${remoteId}` : def ? `${source === 'local' ? 'local' : 'link'}:${def.id}` : '';
  const isFav = Boolean(favKey && state.progress.favoriteIds.includes(favKey));

  const onToggleFavorite = async () => {
    if (!favKey) return;
    if (!def && !remote) return;
    const on = !isFav;
    toggleFavorite(favKey);
    sfx('toggle');
    if (source === 'remote' && remoteId) {
      try {
        const res = await favoriteRemote(remoteId, state.profile.id, on);
        setFavCount(res.favorites);
      } catch {
        toast('收藏已在本地记录，但暂时无法同步到分享服务。', 'warn');
      }
    } else {
      setFavCount(on ? 1 : 0);
      toast(on ? '已加入收藏（保存在当前浏览器）。' : '已取消收藏。', 'info');
    }
  };

  const share = async () => {
    const url = source === 'remote' && remoteId ? buildShareUrl(null, remoteId) : source === 'local' || source === 'link' ? window.location.href : def ? buildShareUrl(def) : '';
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      toast('分享链接已复制。', 'success');
    } catch {
      toast('浏览器未允许自动复制，请手动复制地址栏链接。', 'warn');
    }
  };

  const openReport = () => {
    setReportReason(REPORT_REASONS[0]);
    setReportDetail('');
    setReportError('');
    setReportOpen(true);
  };

  const submitReport = async () => {
    if (!remoteId || reportBusy) return;
    setReportBusy(true);
    setReportError('');
    try {
      const res = await reportRemote(remoteId, reportReason, reportDetail, state.profile.id);
      setReportOpen(false);
      setReported(true);
      if (res.hidden) {
        toast('举报已提交。该实验累计举报达到阈值，已自动隐藏并等待管理员审核。', 'success');
      } else {
        toast(`举报已提交（当前累计 ${res.reports} 次），管理员会尽快审核。`, 'success');
      }
    } catch (e) {
      setReportError(e instanceof Error ? e.message : '举报提交失败，请稍后再试。');
    } finally {
      setReportBusy(false);
    }
  };

  return (
    <div className="play-page">
      <div className="play-topbar">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('/gallery')}>
          <ArrowLeft size={15} /> 返回实验广场
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('/lab/workshop')}>
          <Blocks size={15} /> 创作自己的实验
        </button>
      </div>

      {loading && (
        <section className="panel play-state">
          <LoaderCircle size={30} className="spin" />
          <h2>正在载入实验…</h2>
          <p>{remoteId ? '正在通过分享服务读取实验定义与版本。' : '正在校验链接中的实验配置。'}</p>
        </section>
      )}

      {!loading && error && (
        <section className="panel play-state play-error" data-testid="play-error">
          <CloudOff size={32} />
          <div className="eyebrow">EXPERIMENT UNAVAILABLE</div>
          <h2>无法打开这份实验</h2>
          <p data-testid="play-error-text">{error}</p>
          {remoteId && (
            <div className="callout callout-warn play-error-note">
              <b><WifiOff size={14} /> 为什么打不开？</b>
              <span>通过 ID 分享的社区实验需要分享服务在线，并且作品未被作者撤回或管理员隐藏。纯静态部署（例如 GitHub Pages）没有分享服务，只能打开把配置编码在链接里的实验。</span>
            </div>
          )}
          <div className="btn-row center">
            <button type="button" className="btn btn-primary" onClick={() => navigate('/gallery')}>
              <Globe2 size={16} /> 去实验广场
            </button>
            {remoteId && (
              <button type="button" className="btn btn-ghost" onClick={() => setReloadTick((t) => t + 1)}>
                重新载入
              </button>
            )}
            <button type="button" className="btn btn-ghost" onClick={() => navigate('/lab/workshop')}>
              <Sparkles size={16} /> 创作工坊
            </button>
          </div>
        </section>
      )}

      {!loading && !error && def && (
        <>
          {reported && (
            <div className="inline-warn" role="status">
              <AlertTriangle size={16} /> 你已提交举报。管理员会在审核页查看；如果该作品只是存在争议，请同时写一条假设或在实验日志中记录你的判断。
            </div>
          )}
          <header className="play-head panel">
            <div className="play-head-main">
              <div className="play-badges">
                {source === 'remote' && <Badge tone="success"><Globe2 size={12} /> 社区公开实验</Badge>}
                {source === 'link' && <Badge tone="amber"><Link2 size={12} /> 链接分享实验</Badge>}
                {source === 'local' && <Badge tone="accent"><Sparkles size={12} /> 我的本机作品</Badge>}
                <Badge tone="accent">{experimentTypeLabel[def.type]}</Badge>
                {remote?.status === 'hidden' && <Badge tone="warn">已隐藏</Badge>}
              </div>
              <h1>{def.title}</h1>
              <p className="play-summary">{def.summary}</p>
              <div className="play-meta">
                <span><UserRound size={14} /> {def.author || '匿名研究员'}</span>
                <span><CalendarDays size={14} /> {formatDateTime(new Date(def.createdAt ?? remote?.createdAt ?? Date.now()).getTime())}</span>
                <span>{def.variables.length} 个变量 · {def.blocks.length} 个模块</span>
                {source === 'remote' && remote && <span>{remote.runs} 次运行</span>}
              </div>
              <div className="gallery-tags">
                {def.tags.map((t) => <span key={t}>#{t}</span>)}
              </div>
            </div>
            <div className="play-head-actions">
              <button type="button" className={`btn btn-ghost fav-wide ${isFav ? 'active' : ''}`} onClick={() => void onToggleFavorite()} data-testid="play-favorite" aria-pressed={isFav}>
                <Heart size={16} fill={isFav ? 'currentColor' : 'none'} /> {isFav ? '已收藏' : '收藏'} · {favCount}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => void share()} data-testid="play-share">
                <Share2 size={16} /> 分享
              </button>
              {source === 'remote' && (
                <button type="button" className="btn btn-ghost danger-text" onClick={openReport} data-testid="play-report">
                  <Flag size={15} /> 举报
                </button>
              )}
            </div>
          </header>

          <div className="play-grid">
            <section className="panel play-runner-panel">
              <div className="section-title-row">
                <div>
                  <div className="eyebrow">RUN EXPERIMENT</div>
                  <h2>运行实验</h2>
                </div>
                <span className="fine-print">由受限规则引擎按步执行 · 无脚本代码</span>
              </div>
              <ExperimentRunner key={`${def.id}-${remote?.updatedAt ?? def.updatedAt ?? ''}`} def={def} testId="play-runner" />
            </section>
            <aside className="play-side">
              <section className="panel">
                <div className="eyebrow">HOW TO EXPLORE</div>
                <h2>怎么玩这份实验</h2>
                <p className="play-instructions">{def.instructions || '这份实验没有额外操作说明。点击“运行”，观察输出曲线与事件；如果有实时输入滑块，可以在运行中拖动它们，看看结果如何变化。'}</p>
                <div className="play-params">
                  <div><span>每步间隔</span><b>{def.settings.tickMs} ms</b></div>
                  <div><span>最大步数</span><b>{def.settings.maxTicks} 步</b></div>
                  <div><span>自动开始</span><b>{def.settings.autoPlay ? '是' : '否'}</b></div>
                  <div><span>终止方式</span><b>到达最大步数 / 手动暂停 / 异常安全停止</b></div>
                </div>
              </section>
              <section className="panel play-source-note">
                {source === 'remote' && (
                  <>
                    <h3><Globe2 size={17} /> 来自分享服务</h3>
                    <p>这份实验的定义保存在分享服务中，分享链接通过作品 ID 访问。发布者更新或撤回后，这里会同步变化。运行次数会在打开时递增。</p>
                  </>
                )}
                {source === 'link' && (
                  <>
                    <h3><Link2 size={17} /> 来自分享链接</h3>
                    <p>这份实验的完整配置编码在当前网址的 <code>#/play?d=…</code> 中，不依赖任何服务器，也不会上传你的任何操作。链接由他人分享而来，请只打开信任来源的链接；它只能运行受限规则引擎，不会执行脚本。</p>
                  </>
                )}
                {source === 'local' && (
                  <>
                    <h3><Sparkles size={17} /> 来自你的本机作品</h3>
                    <p>这是你在创作工坊保存并运行的实验。当前内容来自分享链接中的配置或本机数据；如需修改，请回到创作工坊打开对应草稿。</p>
                  </>
                )}
                <div className="btn-row">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('/lab/workshop')}>
                    <Blocks size={14} /> 做一个类似的实验
                  </button>
                </div>
              </section>
              <section className="panel play-meta-side">
                <h3>变量一览</h3>
                <div className="play-var-list">
                  {def.variables.map((v) => (
                    <div key={v.id}>
                      <code>{v.id}</code>
                      <span>{v.label}</span>
                      <em>{v.kind === 'series' ? '数据序列' : v.role === 'input' ? '实时输入' : v.role === 'output' ? '输出' : '状态'}{v.unit ? ` · ${v.unit}` : ''}</em>
                    </div>
                  ))}
                </div>
              </section>
            </aside>
          </div>
        </>
      )}

      <Modal open={reportOpen} onClose={() => { if (!reportBusy) setReportOpen(false); }} size="md" eyebrow="REPORT CONTENT" title="举报社区实验" testId="play-report-modal">
        <div className="report-form">
          <div className="callout callout-warn">
            <b><AlertTriangle size={14} /> {def?.title}</b>
            <span>举报会提交给分享服务与管理员审核。同一访问者对同一实验只计一次有效举报；累计 3 次不同访问者举报后作品会自动隐藏。</span>
          </div>
          <label className="field">
            <span>举报原因</span>
            <select className="input select" value={reportReason} onChange={(e) => setReportReason(e.target.value)} data-testid="play-report-reason">
              {REPORT_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </label>
          <label className="field">
            <span>补充说明（选填，最多 300 字）</span>
            <textarea className="input textarea" rows={4} maxLength={300} value={reportDetail} onChange={(e) => setReportDetail(e.target.value)} placeholder="请描述具体问题。" data-testid="play-report-detail" />
          </label>
          {reportError && <div className="inline-error" role="alert">{reportError}</div>}
          <div className="btn-row">
            <button type="button" className="btn btn-primary" onClick={() => void submitReport()} disabled={reportBusy} data-testid="play-report-submit">
              {reportBusy ? <LoaderCircle size={15} className="spin" /> : <Flag size={15} />} 提交举报
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setReportOpen(false)} disabled={reportBusy}>取消</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
