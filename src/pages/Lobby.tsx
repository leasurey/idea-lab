import { useMemo, type CSSProperties, type MouseEvent as ReactMouseEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Binary,
  Blocks,
  BookOpenText,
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
import { gateNavigate } from '../core/cinematic';
import { ProgressBar } from '../components/ui';

const LAB_ICONS: Record<LabId, typeof Sigma> = {
  math: Sigma,
  data: Binary,
  network: Network,
  cognition: BrainCircuit,
  reality: DoorOpen,
  workshop: Blocks,
};

/** Six gates placed around the IDEA core, starting at the top and going clockwise. */
const ORBIT_POSITIONS = [
  { x: 50, y: 14 },
  { x: 86, y: 33 },
  { x: 86, y: 67 },
  { x: 50, y: 85 },
  { x: 14, y: 67 },
  { x: 14, y: 33 },
];

function ideaLine(act: number, ending: keyof typeof ENDING_BY_ID | null): string {
  if (ending) return ENDING_BY_ID[ending].lobbyLine;
  switch (act) {
    case 1:
      return '灯都开着，你随便走。想先看曲线也行，想先去看看那台总在半夜响的打印机也行。';
    case 2:
      return '三份记录都放在你面前了。你愿意先信哪一份，我都记着。';
    case 3:
      return '话得一句一句说清楚，不然我们只会听见自己想听的那部分。';
    case 4:
      return '第七观测站不在对外名录里。顾岚也不是故障。';
    default:
      return '问题我留在这里。你打算怎么继续问，我听你的。';
  }
}

function roomTone(act: number): string {
  return ['#78b7ff', '#f5a524', '#35d0a2', '#f472b6', '#b49bff'][Math.max(0, Math.min(4, act - 1))];
}

function gatePoint(event: ReactMouseEvent<HTMLElement>): { x: number; y: number } {
  const rect = event.currentTarget.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

export default function Lobby() {
  const { state } = useGame();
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
  const protocol = ending === 'archive' ? '已关闭' : ending === 'blank' ? '已暂停' : '运行中';
  const storyLabel = ending ? '回看主线与结局' : state.progress.introSeen >= act.id ? '继续主线调查' : `进入${act.numeral} · ${act.title}`;

  return (
    <div className="lobby lobby-v2">
      <section className="lobby-hero lobby-hero-v2">
        <div className="lobby-hero-copy">
          <div className="eyebrow hero-eyebrow">
            <span className="live-dot" /> IDEA RESEARCH INSTITUTE <span className="hero-slash">/</span> 第七观测站 · 公开权限
          </div>
          <h1 className="hero-title">
            <span className="hero-title-en">IDEA LAB</span>
            <span className="hero-title-cn">脑洞研究所</span>
          </h1>
          <p className="hero-question">
            如果一个系统已经知道所有已知答案，<br />
            <em>它还有必要继续研究吗？</em>
          </p>

          <div className="idea-quote idea-transmission">
            <span className="idea-badge">IDEA</span>
            <div className="idea-transmission-body">
              <div className="idea-transmission-meta">
                <span className="idea-wave" aria-hidden="true">
                  <i /><i /><i /><i /><i /><i /><i />
                </span>
                <b>IDEA · 实时信号</b>
                <small>TO: {name} · 未完成协议 {protocol}</small>
              </div>
              <p>{ideaLine(state.progress.act, ending)}</p>
            </div>
          </div>

          <div className="lobby-cta">
            <button
              type="button"
              className="btn btn-primary btn-lg hero-cta-main"
              onClick={(e) => gateNavigate('/story', gatePoint(e))}
              data-testid="lobby-story-cta"
            >
              <BookOpenText size={18} /> {storyLabel} <ArrowRight size={18} />
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-lg"
              onClick={() => document.getElementById('labs')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            >
              <Compass size={17} /> 六间实验室 <span className="cta-orbit-dot">6</span>
            </button>
          </div>

          <div className="lobby-stats hero-telemetry">
            <div>
              <span>研究员</span>
              <b>{name}</b>
              <small>Lv.{level.level} · {level.title}</small>
              <ProgressBar value={level.progress} color="var(--accent)" label="研究等级进度" />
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
              <small>{state.progress.endings.length > 0 ? `已体验 ${state.progress.endings.length} / 3 种结局` : '全部开放 · 无等级门槛'}</small>
            </div>
          </div>
        </div>

        <div className="lobby-hero-visual hero-orbit">
          <div className="orbit-stage">
            <div className="orbit-disc" aria-hidden="true">
              <span className="orbit-line l1" />
              <span className="orbit-line l2" />
              <span className="orbit-line l3" />
              <span className="orbit-ticks" />
              <span className="orbit-sweep" />
            </div>

            <Link
              to="/story"
              className="orbit-core"
              aria-label={`打开主线档案：${endingDef ? `结局 ${endingDef.title}` : `${act.numeral} · ${act.title}`}`}
            >
              <span className="orbit-core-halo" aria-hidden="true" />
              <span className="orbit-core-kicker">IDEA · {ending ? 'ARCHIVED' : 'ONLINE'}</span>
              <b>{endingDef ? { coquestion: '问', blank: '白', archive: '档' }[endingDef.id] : act.numeral}</b>
              <span className="orbit-core-title">{endingDef ? endingDef.title : act.title}</span>
              <small>{endingDef ? '结局已归档 · 点击回看' : '点击继续主线'}</small>
            </Link>

            {LABS.map((lab, i) => {
              const Icon = LAB_ICONS[lab.id];
              const visited = state.progress.labsVisited.includes(lab.id);
              const pos = ORBIT_POSITIONS[i];
              const style = {
                left: `${pos.x}%`,
                top: `${pos.y}%`,
                '--lab-color': lab.accent,
                '--lab-soft': lab.accentSoft,
              } as CSSProperties;
              return (
                <Link
                  key={lab.id}
                  to={lab.route}
                  className={`orbit-gate ${visited ? 'visited' : ''}`}
                  style={style}
                  data-testid={`orbit-gate-${lab.id}`}
                >
                  <span className="orbit-gate-node">
                    <Icon size={20} />
                    <em>{lab.number}</em>
                  </span>
                  <span className="orbit-gate-label">
                    <b>{lab.name}</b>
                    <small>{lab.tagline}</small>
                  </span>
                </Link>
              );
            })}
          </div>
          <p className="orbit-hint">
            <span className="live-dot" /> 六间实验室全部开放 · 选一扇门，直接进入
          </p>
        </div>
      </section>

      <section className="lobby-guide lobby-next" data-testid="lobby-guide">
        <div className="lobby-next-rail" aria-hidden="true">
          <span>NEXT</span>
          <i />
        </div>
        <div className="lobby-guide-copy">
          <div className="eyebrow">{guide.badge}</div>
          <h2>{guide.title}</h2>
          <p>{guide.plain[0]}</p>
        </div>
        <div className="lobby-guide-actions">
          <button
            type="button"
            className="btn btn-primary btn-lg"
            onClick={(e) => gateNavigate(guide.to, gatePoint(e))}
            data-testid="lobby-guide-go"
          >
            {guide.actionLabel} <ArrowRight size={17} />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => window.dispatchEvent(new Event('idea-open-guide'))}
            data-testid="lobby-guide-open"
          >
            <Compass size={14} /> 打开引路
          </button>
        </div>
      </section>

      <section className="lobby-current lobby-saga panel" style={{ ['--act-color' as string]: endingDef?.color ?? roomTone(act.id) }}>
        <span className="saga-ghost-num" aria-hidden="true">{endingDef ? { coquestion: '问', blank: '白', archive: '档' }[endingDef.id] : act.numeral}</span>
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
                    <button type="button" className="btn btn-ghost btn-sm" onClick={(e) => gateNavigate(o.route!, gatePoint(e))}>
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
              <p>问题零还空着。打开主线档案，听 IDEA 把那个问题问完，再决定研究所接下来怎么运行。</p>
            </div>
            <Link to="/story" className="btn btn-primary btn-sm">做出选择</Link>
          </div>
        )}
      </section>

      <section id="labs" className="lobby-labs">
        <div className="section-heading">
          <div>
            <div className="eyebrow">SIX CHAMBERS · OPEN ORBIT</div>
            <h2>六间实验室</h2>
            <p>全部开放，没有等级门槛，也不用按顺序做完。每一间都能自己上手，做过的实验会留在日志里。</p>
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
                <span className="lab-card-ghost" aria-hidden="true">{lab.number}</span>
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
                  <span>推门进入</span>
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
              <p>还没有实验记录。去任意一间实验室，调个参数，点「记录本次观察」，第一条日志就会出现在这里。</p>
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
              <p>还没有归档。六间实验室的角落里散着一些调查档案和边栏资料，做完关键实验或者达成特殊观察，它们会自己归到这里。</p>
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
