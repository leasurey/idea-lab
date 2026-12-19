import { useEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpenText,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  FileText,
  FlaskConical,
  FolderOpen,
  HardDriveDownload,
  Lightbulb,
  Lock,
  Moon,
  Monitor,
  RotateCcw,
  Save,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  UserRound,
  Volume2,
} from 'lucide-react';
import { useGame } from '../core/store';
import { ACHIEVEMENTS, ENDINGS, ENDING_BY_ID, EVIDENCE_BY_ID, EVIDENCE_ENTRIES, EvidenceEntry, STORY_ACTS, levelInfo } from '../core/story';
import { LABS, LAB_BY_ID } from '../core/labs';
import type { GameState, HypothesisStatus, ThemeSetting } from '../core/types';
import { downloadTextFile, parseSaveFile } from '../core/storage';
import { checkApi } from '../core/share';
import { formatDate, formatDateTime } from '../core/format';
import { Badge, EmptyState, ProgressBar, StatBlock, Tabs, Toggle } from '../components/ui';
import { ConfirmModal, Modal } from '../components/Modal';
import { LogPanel } from '../components/LabFrame';

type PTab = 'overview' | 'achievements' | 'evidence' | 'records' | 'data';

const HYP_STATUS: Record<HypothesisStatus, { label: string; tone: 'default' | 'success' | 'danger' | 'warn' }> = {
  open: { label: '待验证', tone: 'default' },
  supported: { label: '得到支持', tone: 'success' },
  refuted: { label: '被反驳', tone: 'danger' },
  inconclusive: { label: '暂无定论', tone: 'warn' },
};

export default function Profile() {
  const { state, updateProfile, buildExport, importSaveState, resetProgress, toast } = useGame();
  const [tab, setTab] = useState<PTab>('overview');
  const [nameDraft, setNameDraft] = useState(state.profile.name);
  const [evidenceOpen, setEvidenceOpen] = useState<EvidenceEntry | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [apiState, setApiState] = useState<'checking' | 'online' | 'offline'>('checking');
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');
  const [pendingImport, setPendingImport] = useState<GameState | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const level = levelInfo(state.progress.xp);
  const initial = (state.profile.name || '研').trim().slice(0, 1);
  const unlockedAchievements = ACHIEVEMENTS.filter((a) => a.check(state));
  const collectedEvidence = state.progress.evidence.map((id) => EVIDENCE_BY_ID[id]).filter(Boolean);
  const currentAct = STORY_ACTS.find((a) => a.id === state.progress.act) ?? STORY_ACTS[0];

  useEffect(() => {
    setNameDraft(state.profile.name);
  }, [state.profile.name]);

  useEffect(() => {
    if (tab !== 'data') return;
    let alive = true;
    setApiState('checking');
    void checkApi().then((ok) => {
      if (alive) setApiState(ok ? 'online' : 'offline');
    });
    return () => {
      alive = false;
    };
  }, [tab]);

  const saveName = () => {
    const next = nameDraft.trim().slice(0, 16);
    if (!next) {
      setNameDraft(state.profile.name);
      toast('研究员代号不能为空。', 'warn');
      return;
    }
    if (next !== state.profile.name) {
      updateProfile({ name: next });
      toast('研究员代号已更新。', 'success');
    }
  };

  const exportSave = () => {
    const data = buildExport();
    downloadTextFile(`idea-lab-save-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2));
    toast('完整存档已导出（包含档案、日志、假设、原创实验与设置）。', 'success');
  };

  const tryImport = (text: string) => {
    const parsed = parseSaveFile(text);
    if (!parsed.ok || !parsed.state) {
      setImportError(parsed.error ?? '存档无法识别。');
      setPendingImport(null);
      return;
    }
    setImportError('');
    setPendingImport(parsed.state);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 2_000_000) {
      setImportError('存档文件过大（上限 2 MB）。');
      return;
    }
    tryImport(await file.text());
    if (fileRef.current) fileRef.current.value = '';
  };

  const tabs = [
    { id: 'overview', label: '档案总览' },
    { id: 'achievements', label: '成就', badge: `${unlockedAchievements.length}/${ACHIEVEMENTS.length}` },
    { id: 'evidence', label: '档案库', badge: `${collectedEvidence.length}` },
    { id: 'records', label: '实验日志', badge: `${state.progress.logs.length}` },
    { id: 'data', label: '存档与设置' },
  ];

  return (
    <div className="profile-page">
      <header className="profile-header">
        <div className="profile-avatar">{initial}</div>
        <div className="profile-identity">
          <div className="eyebrow">RESEARCHER PROFILE · 研究员档案</div>
          <div className="profile-name-row">
            <input
              className="profile-name-input"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value.slice(0, 16))}
              onBlur={saveName}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              }}
              maxLength={16}
              aria-label="研究员代号"
              data-testid="profile-name"
            />
            <span className="profile-id">{state.profile.id}</span>
          </div>
          <p>
            Lv.{level.level} {level.title} · {state.progress.xp} 研究经验 · 加入于 {formatDate(state.profile.createdAt)}
          </p>
          <div className="profile-level-bar">
            <ProgressBar value={level.progress} color="var(--accent)" label="研究等级进度" />
            <span>{level.next ? `距 Lv.${level.next.level} ${level.next.title} 还差 ${level.toNext} XP` : '已达最高等级 · 首席提问官'}</span>
          </div>
        </div>
        <div className="profile-header-badges">
          <Badge tone="accent">{currentAct.numeral} · {state.progress.ending ? ENDING_BY_ID[state.progress.ending].title : currentAct.title}</Badge>
          <Badge tone={state.profile.onboarded ? 'success' : 'default'}>{state.profile.onboarded ? '公开研究员 · 已接入' : '尚未接入'}</Badge>
        </div>
      </header>

      <Tabs tabs={tabs} active={tab} onChange={(id) => setTab(id as PTab)} ariaLabel="研究员档案分页" className="profile-tabs" />

      {tab === 'overview' && (
        <div className="profile-overview">
          <div className="stat-grid">
            <StatBlock label="实验运行记录" value={state.counters.experiments} hint={`${state.progress.logs.length} 条日志保存在本机`} />
            <StatBlock label="已归档证据" value={`${collectedEvidence.length} / ${EVIDENCE_ENTRIES.length}`} hint="调查证据与边栏档案" />
            <StatBlock label="已探索实验室" value={`${state.progress.labsVisited.length} / 6`} hint="全部开放，无等级门槛" />
            <StatBlock label="原创实验" value={state.progress.customExperiments.length} hint={`${state.progress.customExperiments.filter((e) => e.published).length} 份已公开或生成分享`} />
            <StatBlock label="假设与检验" value={state.progress.hypotheses.length} hint={`${state.progress.hypotheses.filter((h) => h.status !== 'open').length} 条已给出结论`} />
            <StatBlock label="已体验结局" value={`${state.progress.endings.length} / 3`} hint="可通过重新抉择收集全部结局" />
          </div>

          <div className="profile-two">
            <section className="panel">
              <div className="section-title-row">
                <div>
                  <div className="eyebrow">RESEARCH JOURNEY</div>
                  <h2>研究轨迹</h2>
                </div>
              </div>
              <div className="journey-list">
                {STORY_ACTS.map((a) => {
                  const done = a.id < state.progress.act || (a.id === state.progress.act && Boolean(state.progress.ending));
                  const current = a.id === state.progress.act;
                  return (
                    <div key={a.id} className={`journey-item ${done ? 'done' : ''} ${current ? 'current' : ''}`}>
                      <span className="journey-dot">{done ? <CheckCircle2 size={17} /> : a.id}</span>
                      <div>
                        <b>{a.numeral} · {a.title}</b>
                        <p>{done ? a.synopsis : current ? (a.objectives.length ? `进行中 · ${a.objectives.filter((o) => o.check(state)).length} / ${a.objectives.length} 项任务完成` : '等待你的最终抉择') : '尚未到达'}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="journey-chips">
                {LABS.map((lab) => (
                  <span key={lab.id} className={`journey-chip ${state.progress.labsVisited.includes(lab.id) ? 'visited' : ''}`}>
                    <i style={{ background: lab.accent }} /> {lab.number} {lab.name} {state.progress.labsVisited.includes(lab.id) && <CheckCircle2 size={13} />}
                  </span>
                ))}
              </div>
            </section>

            <section className="panel">
              <div className="section-title-row">
                <div>
                  <div className="eyebrow">ENDINGS</div>
                  <h2>结局收藏</h2>
                </div>
                <span className="count-pill">{state.progress.endings.length} / {ENDINGS.length}</span>
              </div>
              <div className="ending-collection">
                {ENDINGS.map((e) => {
                  const unlocked = state.progress.endings.includes(e.id);
                  const active = state.progress.ending === e.id;
                  return (
                    <div key={e.id} className={`ending-collect-card ${unlocked ? 'unlocked' : 'locked'} ${active ? 'active' : ''}`} style={{ ['--ending-color' as string]: e.color }}>
                      <span className="ending-collect-glyph">{unlocked ? { coquestion: '问', blank: '白', archive: '档' }[e.id] : <Lock size={16} />}</span>
                      <div>
                        <b>{unlocked ? e.title : '尚未体验的结局'} {active && <Badge tone="success">当前结局</Badge>}</b>
                        <p>{unlocked ? e.thesis : '完成主线第五幕，做出选择后可在此回看。'}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="callout">
                <b>成长只记录，不设门槛</b>
                <span>研究等级与成就只记录你的探索轨迹，并解锁档案收藏；六间实验室、所有实验和存档功能从接入起就完全开放，不会因为等级或结局被锁定。</span>
              </div>
            </section>
          </div>
        </div>
      )}

      {tab === 'achievements' && (
        <div className="achievements-wrap">
          <div className="section-heading">
            <div>
              <div className="eyebrow">ACHIEVEMENTS</div>
              <h2>成就与里程碑</h2>
              <p>已解锁 {unlockedAchievements.length} / {ACHIEVEMENTS.length}。成就只记录成长，不会限制任何基础实验。</p>
            </div>
            <ProgressBar value={unlockedAchievements.length / ACHIEVEMENTS.length} color="var(--accent)" label="成就完成度" />
          </div>
          <div className="achievement-grid">
            {ACHIEVEMENTS.map((a) => {
              const unlocked = a.check(state);
              return (
                <article key={a.id} className={`achievement-card panel ${unlocked ? 'unlocked' : 'locked'}`} data-testid={`achievement-${a.id}`}>
                  <div className="achievement-icon">{unlocked ? <Award size={22} /> : <Lock size={18} />}</div>
                  <div>
                    <h3>{a.title}</h3>
                    <p>{a.description}</p>
                    <span className={`badge badge-${unlocked ? 'success' : 'default'}`}>{unlocked ? '已解锁' : '未解锁'}</span>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'evidence' && (
        <div className="evidence-library">
          <div className="section-heading">
            <div>
              <div className="eyebrow">EVIDENCE LIBRARY</div>
              <h2>档案库</h2>
              <p>已归档 {collectedEvidence.length} / {EVIDENCE_ENTRIES.length} 份。调查证据来自主线关键实验，边栏档案藏在更进一步的观察里。</p>
            </div>
          </div>
          <div className="evidence-library-grid">
            {EVIDENCE_ENTRIES.map((ev) => {
              const unlocked = state.progress.evidence.includes(ev.id);
              return unlocked ? (
                <button key={ev.id} type="button" className="panel ev-lib-card unlocked" onClick={() => setEvidenceOpen(ev)} data-testid={`ev-lib-${ev.id}`}>
                  <div className="ev-lib-top">
                    <Badge tone={ev.level === 'side' ? 'amber' : 'accent'}>{ev.level === 'side' ? '边栏档案' : '调查证据'}</Badge>
                    <span>{LAB_BY_ID[ev.lab].number} {LAB_BY_ID[ev.lab].name}</span>
                  </div>
                  <h3>{ev.title}</h3>
                  <p>{ev.summary}</p>
                  <div className="ev-lib-foot"><span>{ev.source}</span><ArrowIcon /></div>
                </button>
              ) : (
                <div key={ev.id} className="panel ev-lib-card locked">
                  <div className="ev-lib-top">
                    <Badge>{ev.level === 'side' ? '边栏档案' : '调查证据'}</Badge>
                    <span>{LAB_BY_ID[ev.lab].number} {LAB_BY_ID[ev.lab].name}</span>
                  </div>
                  <h3><Lock size={15} /> 未归档档案</h3>
                  <p>在第 {ev.act} 幕相关实验室中完成更深入的观察或任务后自动归档。</p>
                  <div className="ev-lib-foot"><span>等待发现</span></div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'records' && (
        <div className="profile-records">
          <div className="section-heading">
            <div>
              <div className="eyebrow">NOTEBOOK</div>
              <h2>实验日志与假设板</h2>
              <p>日志最多保留最近 300 条；假设板记录你的猜想以及它是被支持、被反驳，还是暂无定论。所有记录随本地存档保存。</p>
            </div>
            <div className="btn-row">
              <button type="button" className="btn btn-primary" onClick={() => setLogOpen(true)} data-testid="open-all-logs">
                <BookOpenText size={16} /> 打开完整日志与假设板
              </button>
            </div>
          </div>
          <div className="stat-grid compact">
            <StatBlock label="全部日志" value={state.progress.logs.length} />
            <StatBlock label="待验证假设" value={state.progress.hypotheses.filter((h) => h.status === 'open').length} />
            <StatBlock label="得到支持" value={state.progress.hypotheses.filter((h) => h.status === 'supported').length} />
            <StatBlock label="被反驳" value={state.progress.hypotheses.filter((h) => h.status === 'refuted').length} />
          </div>
          <div className="profile-two">
            <section className="panel">
              <div className="section-title-row"><h2>最近日志</h2><span className="fine-print">显示最近 10 条 / 共 {state.progress.logs.length} 条</span></div>
              {state.progress.logs.length === 0 ? (
                <EmptyState icon={<ScrollText size={24} />} title="还没有日志">在实验室点击“记录本次观察”后，日志会出现在这里。</EmptyState>
              ) : (
                <div className="log-list">
                  {state.progress.logs.slice(0, 10).map((log) => (
                    <article key={log.id} className="log-item">
                      <div className="log-top">
                        <Badge>{LAB_BY_ID[log.lab].number} {LAB_BY_ID[log.lab].name}</Badge>
                        <time>{formatDateTime(log.ts)}</time>
                      </div>
                      <h3>{log.title}</h3>
                      <p>{log.summary}</p>
                      {log.result && <div className="log-result"><b>结果</b> {log.result}</div>}
                    </article>
                  ))}
                </div>
              )}
            </section>
            <section className="panel">
              <div className="section-title-row"><h2>假设板</h2><span className="fine-print">共 {state.progress.hypotheses.length} 条</span></div>
              {state.progress.hypotheses.length === 0 ? (
                <EmptyState icon={<Lightbulb size={24} />} title="还没有假设">在任意实验室点击“日志与假设”，写下可被实验检验的猜想。</EmptyState>
              ) : (
                <div className="hyp-list">
                  {state.progress.hypotheses.slice(0, 8).map((h) => (
                    <article key={h.id} className="hyp-card">
                      <div className="hyp-head">
                        <div className="hyp-q">{h.question}</div>
                        <Badge tone={HYP_STATUS[h.status].tone}>{HYP_STATUS[h.status].label}</Badge>
                      </div>
                      <div className="hyp-meta">
                        <span>{LAB_BY_ID[h.lab].name}</span>
                        <span>{formatDateTime(h.createdAt)}</span>
                      </div>
                      {h.prediction && <div className="hyp-pred"><span>预测</span>{h.prediction}</div>}
                      {h.note && <p className="fine-print">结论：{h.note}</p>}
                    </article>
                  ))}
                  <button type="button" className="btn btn-ghost btn-block" onClick={() => setLogOpen(true)}>管理全部假设</button>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {tab === 'data' && (
        <div className="profile-data">
          <div className="profile-two">
            <section className="panel">
              <div className="section-title-row">
                <div>
                  <div className="eyebrow">LOCAL SAVE</div>
                  <h2>存档管理</h2>
                </div>
                <Badge tone={state.profile.id ? 'success' : 'default'}><ShieldCheck size={13} /> 自动保存已开启</Badge>
              </div>
              <p className="fine-print">
                进度保存在当前浏览器的 localStorage（键名 <code>idea-lab-save-v1</code>），每次改动后约 0.3 秒自动写入，并在覆盖前保留上一版到备用键 <code>idea-lab-save-backup-v1</code>。换浏览器、清除站点数据或换设备前，请先导出存档文件。
              </p>
              <div className="save-actions">
                <button type="button" className="btn btn-primary" onClick={exportSave} data-testid="save-export">
                  <Download size={16} /> 导出完整存档 JSON
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => fileRef.current?.click()}>
                  <Upload size={16} /> 从文件导入存档
                </button>
                <input ref={fileRef} type="file" accept=".json,application/json" className="sr-only" onChange={(e) => void handleFile(e.target.files?.[0])} data-testid="save-file" />
              </div>
              <label className="field">
                <span>或粘贴存档 JSON</span>
                <textarea
                  className="input textarea input-mono"
                  rows={5}
                  value={importText}
                  onChange={(e) => { setImportText(e.target.value); setImportError(''); }}
                  placeholder='{"app":"idea-lab","kind":"save","version":1,"state":{...}}'
                  spellCheck={false}
                  data-testid="save-import-text"
                />
              </label>
              {importError && <div className="inline-error" role="alert">{importError}</div>}
              <div className="btn-row">
                <button type="button" className="btn btn-ghost" disabled={!importText.trim()} onClick={() => tryImport(importText)} data-testid="save-import-validate">
                  <HardDriveDownload size={16} /> 校验并导入
                </button>
                <span className="fine-print">导入前会校验版本、字段与数值范围；未知字段会被丢弃。</span>
              </div>
              <div className="danger-zone">
                <div>
                  <b><Trash2 size={15} /> 重置研究进度</b>
                  <p>清空当前浏览器中的实验档案、日志、假设、原创作品与结局收藏，保留你的代号和界面设置。此操作不可撤销，建议先导出存档。</p>
                </div>
                <button type="button" className="btn btn-ghost danger-text" onClick={() => setResetOpen(true)} data-testid="save-reset">
                  <RotateCcw size={15} /> 重置进度
                </button>
              </div>
            </section>

            <div className="stack-col">
              <section className="panel">
                <div className="eyebrow">SETTINGS</div>
                <h2>界面与体验</h2>
                <div className="field">
                  <span>界面主题</span>
                  <div className="segmented theme-segment" role="radiogroup" aria-label="界面主题">
                    {(
                      [
                        ['system', '跟随系统', Monitor],
                        ['light', '浅色', Sun],
                        ['dark', '深色', Moon],
                      ] as const
                    ).map(([id, label, Icon]) => (
                      <button key={id} type="button" role="radio" aria-checked={state.profile.theme === id} className={state.profile.theme === id ? 'active' : ''} onClick={() => updateProfile({ theme: id as ThemeSetting })} data-testid={`theme-${id}`}>
                        <Icon size={15} /> {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="settings-toggles">
                  <Toggle checked={state.profile.sound} onChange={(sound) => updateProfile({ sound })} label="界面音效与环境氛围" hint="使用 Web Audio 在本地合成，不下载任何音频文件；首次点击页面后才会发声。" />
                  <Toggle checked={state.profile.reduceMotion} onChange={(reduceMotion) => updateProfile({ reduceMotion })} label="减少动画" hint="关闭相位切换、扫描与页面过渡的大幅动效；也会遵循系统的“减少动态效果”设置。" />
                </div>
              </section>

              <section className="panel">
                <div className="eyebrow">STORAGE BOUNDARY</div>
                <h2>本地存档与云端分享</h2>
                <div className="storage-status">
                  <div><HardDriveDownload size={17} /><span>研究存档：<b>仅保存在当前浏览器</b></span><Badge tone="success">自动保存</Badge></div>
                  <div>
                    {apiState === 'online' ? <Cloud size={17} /> : apiState === 'checking' ? <Cloud size={17} /> : <CloudOff size={17} />}
                    <span>公开分享服务：<b>{apiState === 'online' ? '在线（实验广场与公开作品可同步）' : apiState === 'checking' ? '检测中…' : '未连接（使用链接分享模式）'}</b></span>
                    <Badge tone={apiState === 'online' ? 'success' : 'default'}>{apiState === 'online' ? '在线' : apiState === 'checking' ? '检测中' : '静态模式'}</Badge>
                  </div>
                </div>
                <p className="fine-print">
                  公开分享服务只保存你主动发布的实验定义、作品元数据与举报记录，不会上传或同步你的研究存档、日志、姓名或邮箱。本页面不会把本地存储冒充云端同步。如果部署了后端，发布的作品会进入公共实验广场。
                </p>
                <div className="storage-facts">
                  <div><span>存档版本</span><b>v1</b></div>
                  <div><span>日志上限</span><b>300 条</b></div>
                  <div><span>原创作品上限</span><b>60 份</b></div>
                  <div><span>导出内容</span><b>完整 GameState</b></div>
                </div>
              </section>
            </div>
          </div>
        </div>
      )}

      {/* Evidence modal */}
      <Modal open={Boolean(evidenceOpen)} onClose={() => setEvidenceOpen(null)} size="lg" eyebrow={evidenceOpen ? `${evidenceOpen.source} · ${evidenceOpen.level === 'side' ? '边栏档案' : '调查证据'}` : ''} title={evidenceOpen?.title}>
        {evidenceOpen && (
          <div className="evidence-modal">
            <div className="evidence-modal-tags">{evidenceOpen.tags.map((t) => <Badge key={t}>{t}</Badge>)}</div>
            <p className="evidence-modal-summary">{evidenceOpen.summary}</p>
            {evidenceOpen.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
            <p className="fine-print">档案编号：{evidenceOpen.id} · 归档于 {LAB_BY_ID[evidenceOpen.lab]?.name}</p>
          </div>
        )}
      </Modal>

      <LogPanel open={logOpen} onClose={() => setLogOpen(false)} />

      <ConfirmModal
        open={Boolean(pendingImport)}
        onClose={() => setPendingImport(null)}
        title="导入这份存档？"
        description={
          pendingImport ? (
            <div>
              <p>将被导入的研究员：<b>{pendingImport.profile.name || '未命名'}</b>（{pendingImport.profile.id}）</p>
              <p>包含 {pendingImport.progress.logs.length} 条日志、{pendingImport.progress.evidence.length} 份档案、{pendingImport.progress.customExperiments.length} 份原创实验；主线进度：第 {pendingImport.progress.act} 幕。</p>
              <p className="fine-print">导入会覆盖当前浏览器中的研究进度与设置，建议先导出当前存档。</p>
            </div>
          ) : (
            ''
          )
        }
        confirmLabel="覆盖并导入"
        danger
        onConfirm={() => {
          if (!pendingImport) return;
          const res = importSaveState(pendingImport);
          if (res.ok) {
            setImportText('');
            setPendingImport(null);
            setTab('overview');
          } else {
            toast(res.error ?? '导入失败', 'error');
          }
        }}
      />

      <ConfirmModal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="确定重置全部研究进度？"
        description="这会清空档案、实验日志、假设、原创作品、结局收藏与研究等级，且无法撤销。你的代号与界面设置会保留。"
        confirmLabel="清空进度"
        danger
        onConfirm={resetProgress}
      />
    </div>
  );
}

function ArrowIcon() {
  return <Sparkles size={14} />;
}
