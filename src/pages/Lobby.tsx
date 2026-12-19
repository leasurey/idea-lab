import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Binary,
  Blocks,
  BookOpenText,
  Bot,
  BrainCircuit,
  Check,
  CheckCircle2,
  Circle,
  Compass,
  DoorOpen,
  FlaskConical,
  Network,
  ScrollText,
  Sigma,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { LABS } from '../core/labs';
import { ENDING_BY_ID, EVIDENCE_BY_ID, STORY_ACTS, levelInfo } from '../core/story';
import { useGame } from '../core/store';
import type { LabId } from '../core/types';
import { formatDateTime, timeAgo } from '../core/format';
import { nextGuideStep } from '../core/guide';
import { ProgressBar } from '../components/ui';

const LAB_ICONS: Record<LabId, typeof Sigma> = {
  math: Sigma,
  data: Binary,
  network: Network,
  cognition: BrainCircuit,
  reality: DoorOpen,
  workshop: Blocks,
};

function ideaLine(act: number, ending: keyof typeof ENDING_BY_ID | null): string {
  if (ending) return ENDING_BY_ID[ending].lobbyLine;
  switch (act) {
    case 1:
      return '访问已开放。建议从一次函数观察开始；如果你更想去别处，也完全可以。';
    case 2:
      return '三条异常记录正在等待比对。数学、数据与网络各自保留了一部分答案。';
    case 3:
      return '证据不会替你选择解释，但会限制你能承担的解释。';
    case 4:
      return '第七观测站未写入现实索引。请记住：顾岚不是故障。';
    default:
      return '我的问题还在等待。你不需要给出标准答案，只需要决定如何继续提问。';
  }
}

function roomTone(act: number): string {
  return ['#5b8def', '#f5a524', '#30c27a', '#f472b6', '#a78bfa'][Math.max(0, Math.min(4, act - 1))];
}

export default function Lobby() {
  const { state } = useGame();
  const navigate = useNavigate();
  const act = STORY_ACTS.find((a) => a.id === state.progress.act) ?? STORY_ACTS[0];
  const level = levelInfo(state.progress.xp);
  const ending = state.progress.ending;
  const endingDef = ending ? ENDING_BY_ID[ending] : null;

  const objectiveState = useMemo(
    () => act.objectives.map((o) => ({ ...o, done: o.check(state), progress: o.progress?.(state) })),
    [act, state],
  );
  const doneCount = objectiveState.filter((o) => o.done).length;
  const recentLogs = state.progress.logs.slice(0, 3);
  const recentEvidence = state.progress.evidence
    .map((id) => EVIDENCE_BY_ID[id])
    .filter(Boolean)
    .slice(-2)
    .reverse();
  const name = state.profile.name || '新研究员';
  const guide = useMemo(() => nextGuideStep(state), [state]);

  return (
    <div className="lobby">
      <section className="lobby-hero panel">
        <div className="lobby-hero-copy">
          <div className="eyebrow"><span className="live-dot" /> IDEA RESEARCH INSTITUTE · 公开研究员权限</div>
          <h1>
            欢迎回来，<span className="hero-name">{name}</span>
          </h1>
          <p className="lobby-tagline">如果一个看似荒诞的问题值得认真研究，那么它就值得拥有一间实验室。</p>
          <div className="idea-quote">
            <span className="idea-badge">IDEA</span>
            <p>{ideaLine(state.progress.act, ending)}</p>
          </div>
          <div className="lobby-cta">
            <button type="button" className="btn btn-primary btn-lg" onClick={() => navigate('/story')} data-testid="lobby-story-cta">
              <BookOpenText size={18} /> {ending ? '回看主线与结局' : state.progress.introSeen >= act.id ? '继续主线调查' : `进入${act.numeral} · ${act.title}`}
            </button>
            <button type="button" className="btn btn-ghost btn-lg" onClick={() => document.getElementById('labs')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
              <Compass size={18} /> 探索六间实验室
            </button>
          </div>
          <div className="lobby-stats">
            <div>
              <span>研究等级</span>
              <b>Lv.{level.level} · {level.title}</b>
              <ProgressBar value={level.progress} color="var(--accent)" label="研究等级进度" />
              <small>{level.next ? `距下一等级还需 ${level.toNext} 研究经验` : '已达最高研究等级'}</small>
            </div>
            <div>
              <span>已记录实验</span>
              <b>{state.counters.experiments}<small> 次</small></b>
              <small>{state.progress.logs.length} 条日志保存在本机</small>
            </div>
            <div>
              <span>已归档证据</span>
              <b>{state.progress.evidence.length}<small> 份</small></b>
              <small>来自六大实验室的调查记录</small>
            </div>
            <div>
              <span>已探索实验室</span>
              <b>{state.progress.labsVisited.length}<small> / 6</small></b>
              <small>{state.progress.endings.length > 0 ? `已体验 ${state.progress.endings.length} / 3 种结局` : '所有实验室始终开放'}</small>
            </div>
          </div>
        </div>
        <div className="lobby-hero-visual" aria-hidden="true">
          <div className="idea-orb">
            <span className="orb-core" />
            <span className="orb-ring ring-a" />
            <span className="orb-ring ring-b" />
            <span className="orb-ring ring-c" />
            <span className="orb-pulse" />
          </div>
          <div className="orb-caption">
            <span>IDEA · CENTRAL RESEARCH SYSTEM</span>
            <b>在线 · 未完成协议{ending === 'archive' ? '已关闭' : ending === 'blank' ? '已暂停' : '运行中'}</b>
          </div>
        </div>
      </section>

      <section className="lobby-guide panel" data-testid="lobby-guide">
        <div className="lobby-guide-mark" aria-hidden="true">
          <Bot size={23} />
        </div>
        <div className="lobby-guide-copy">
          <div className="eyebrow">不知道从哪开始？ · {guide.badge}</div>
          <h2>{guide.title}</h2>
          <p>{guide.plain[0]}</p>
        </div>
        <div className="lobby-guide-actions">
          <button type="button" className="btn btn-primary btn-lg" onClick={() => navigate(guide.to)} data-testid="lobby-guide-go">
            {guide.actionLabel} <ArrowRight size={17} />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => window.dispatchEvent(new Event('idea-open-guide'))}
            data-testid="lobby-guide-open"
          >
            <Bot size={14} /> 一步一步教我
          </button>
        </div>
      </section>

      <section className="lobby-current panel" style={{ ['--act-color' as string]: endingDef?.color ?? roomTone(act.id) }}>
        <div className="lobby-current-head">
          <div>
            <div className="eyebrow">MAIN ARCHIVE · {act.numeral}</div>
            <h2>{act.title} <small>{act.subtitle}</small></h2>
          </div>
          <Link to="/story" className="btn btn-ghost btn-sm">
            打开主线档案 <ArrowRight size={15} />
          </Link>
        </div>
        {endingDef ? (
          <div className="lobby-ending-strip">
            <CheckCircle2 size={20} />
            <div>
              <b>结局已归档：{endingDef.title} · {endingDef.en}</b>
              <p>{endingDef.thesis}</p>
            </div>
          </div>
        ) : act.objectives.length > 0 ? (
          <>
            <div className="lobby-objective-head">
              <span>当前研究任务</span>
              <b>{doneCount} / {objectiveState.length} 已完成</b>
            </div>
            <ProgressBar value={objectiveState.length ? doneCount / objectiveState.length : 0} color={roomTone(act.id)} label="本幕任务进度" />
            <div className="lobby-objectives">
              {objectiveState.map((o) => (
                <div key={o.id} className={`lobby-objective ${o.done ? 'done' : ''}`}>
                  {o.done ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                  <span>{o.label}</span>
                  {o.progress && <em>{o.progress}</em>}
                  {o.route && !o.done && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate(o.route!)}>
                      前往 <ArrowRight size={13} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="lobby-ending-strip">
            <Sparkles size={20} />
            <div>
              <b>第五幕 · 新的问题</b>
              <p>问题零等待着一个决定。打开主线档案，听完 IDEA 的提问，然后选择研究所接下来的运行方式。</p>
            </div>
            <Link to="/story" className="btn btn-primary btn-sm">做出选择</Link>
          </div>
        )}
      </section>

      <section id="labs" className="lobby-labs">
        <div className="section-heading">
          <div>
            <div className="eyebrow">SIX OPEN LABORATORIES</div>
            <h2>六大实验室</h2>
            <p>全部开放。没有等级门槛，不需要按顺序完成；每间实验室都有自己的实验、观察记录与边栏档案。</p>
          </div>
          <span className="open-stamp"><Check size={14} /> 6 / 6 开放中</span>
        </div>
        <div className="lab-grid-cards">
          {LABS.map((lab) => {
            const Icon = LAB_ICONS[lab.id];
            const visited = state.progress.labsVisited.includes(lab.id);
            return (
              <Link
                key={lab.id}
                to={lab.route}
                className="lab-card panel"
                style={{ ['--lab-color' as string]: lab.accent, ['--lab-soft' as string]: lab.accentSoft }}
                data-testid={`lab-card-${lab.id}`}
              >
                <div className="lab-card-top">
                  <span className="lab-card-num">{lab.number}</span>
                  <span className="lab-card-icon"><Icon size={22} /></span>
                  {visited && <span className="lab-card-visited"><Check size={12} /> 已探索</span>}
                </div>
                <div className="lab-card-en">{lab.en}</div>
                <h3>{lab.name}</h3>
                <p className="lab-card-tag">{lab.tagline}</p>
                <p className="lab-card-desc">{lab.description}</p>
                <div className="lab-card-tags">
                  {lab.features.slice(0, 4).map((f) => <span key={f}>{f}</span>)}
                </div>
                <div className="lab-card-foot">
                  <span>进入实验室</span>
                  <ArrowRight size={17} />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <div className="lobby-lower">
        <section className="panel">
          <div className="lobby-lower-head">
            <div>
              <div className="eyebrow">RECENT LOGS</div>
              <h2>近期实验日志</h2>
            </div>
            <Link to="/profile" className="btn btn-ghost btn-sm"><UserRound size={15} /> 研究员档案</Link>
          </div>
          {recentLogs.length === 0 ? (
            <div className="lobby-empty">
              <FlaskConical size={22} />
              <p>还没有实验记录。进入任意一间实验室，调整参数并点击“记录本次观察”，这里就会出现你的第一条日志。</p>
            </div>
          ) : (
            <div className="lobby-log-list">
              {recentLogs.map((log) => (
                <div key={log.id} className="lobby-log-item">
                  <div>
                    <b>{log.title}</b>
                    <span>{timeAgo(log.ts)} · {log.result || log.summary.slice(0, 48)}</span>
                  </div>
                  <code>{formatDateTime(log.ts).slice(11)}</code>
                </div>
              ))}
            </div>
          )}
        </section>
        <section className="panel">
          <div className="lobby-lower-head">
            <div>
              <div className="eyebrow">EVIDENCE ARCHIVE</div>
              <h2>最新归档</h2>
            </div>
            <Link to="/story" className="btn btn-ghost btn-sm"><ScrollText size={15} /> 全部档案</Link>
          </div>
          {recentEvidence.length === 0 ? (
            <div className="lobby-empty">
              <ScrollText size={22} />
              <p>六间实验室里藏着调查档案与边栏资料。完成关键实验或达成特殊观察，它们会自动归档到这里。</p>
            </div>
          ) : (
            <div className="lobby-evidence-list">
              {recentEvidence.map((ev) => (
                <div key={ev.id} className="lobby-evidence-item">
                  <span>{ev.source}</span>
                  <b>{ev.title}</b>
                  <p>{ev.summary}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <footer className="lobby-footer">
        <span>IDEA LAB · 脑洞研究所</span>
        <span>A Playground for Curious Minds</span>
        <span className="lobby-footer-links">
          <Link to="/gallery">实验广场</Link>
          <Link to="/lab/workshop">自由创造工坊</Link>
          <Link to="/admin">内容管理</Link>
        </span>
      </footer>
    </div>
  );
}
