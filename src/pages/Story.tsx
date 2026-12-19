import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpenText,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  Clock,
  FileText,
  History,
  Lock,
  Pause,
  Play,
  RotateCcw,
  ScrollText,
  Sparkles,
  SkipForward,
  X,
} from 'lucide-react';
import { useGame } from '../core/store';
import {
  DialogueBeat,
  ENDINGS,
  ENDING_BY_ID,
  EVIDENCE_BY_ID,
  EVIDENCE_ENTRIES,
  EvidenceEntry,
  STORY_ACTS,
  StoryAct,
} from '../core/story';
import { LAB_BY_ID } from '../core/labs';
import type { EndingId } from '../core/types';
import { Modal, ConfirmModal } from '../components/Modal';
import { Badge, ProgressBar } from '../components/ui';
import { sfx } from '../core/audio';
import { LAB_ICONS_MAP } from '../components/labIcons';

interface PlayingState {
  type: 'intro' | 'outro';
  actId: number;
  index: number;
}

const ENDING_GLYPH: Record<EndingId, string> = { coquestion: '问', blank: '白', archive: '档' };

const ACT_PLACE: Record<number, string> = {
  1: '第七观测站 · 接入层',
  2: '档案廊 · 03:42',
  3: '交叉验证室 · 三盏灯下',
  4: '第七观测站 · 相位未定',
  5: '问题零 · 等待回答',
};

function artUrl(file: string): string {
  // Resolve against the document so the URL stays correct when used inside a CSS custom property.
  return new URL(`${import.meta.env.BASE_URL}${file}`, document.baseURI).href;
}

function speakerClass(speaker: string): string {
  if (speaker === 'IDEA') return 'sp-idea';
  if (speaker === '林栖') return 'sp-lin';
  if (speaker === '顾岚') return 'sp-gu';
  if (speaker === '系统') return 'sp-system';
  return 'sp-you';
}

function speakerAvatar(speaker: string): string {
  if (speaker === 'IDEA') return 'I';
  if (speaker === '林栖') return '林';
  if (speaker === '顾岚') return '顾';
  if (speaker === '系统') return '系';
  return '你';
}

function speakerLabel(speaker: string): string {
  return speaker === '你' ? '研究员（你）' : speaker;
}

function DialogueLine({ beat, active }: { beat: DialogueBeat; active?: boolean }) {
  return (
    <div className={`dlg-line ${speakerClass(beat.speaker)} ${active ? 'active' : ''} ${beat.tone === 'alert' ? 'alert' : ''}`}>
      <span className="dlg-avatar">{speakerAvatar(beat.speaker)}</span>
      <div className="dlg-bubble">
        <b>{speakerLabel(beat.speaker)}</b>
        <p>{beat.text}</p>
      </div>
    </div>
  );
}

/**
 * Full-screen cinematic dialogue. One line fills the stage at a time over original key art;
 * click anywhere (or Space / Enter / →) to advance. No inner scroll box.
 */
function DialogueStage({
  act,
  playing,
  onNext,
  onSkip,
}: {
  act: StoryAct;
  playing: PlayingState;
  onNext: () => void;
  onSkip: () => void;
}) {
  const beats = playing.type === 'intro' ? act.intro : act.outro;
  const last = beats[playing.index];
  const isFinal = playing.index >= beats.length - 1;
  const [auto, setAuto] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const beatKey = `${playing.type}-${playing.actId}-${playing.index}`;
  const nextRef = useRef(onNext);
  nextRef.current = onNext;

  // Auto-advance so the player can sit back and listen.
  useEffect(() => {
    if (!auto || isFinal) return;
    const timer = window.setTimeout(() => onNext(), 4600);
    return () => window.clearTimeout(timer);
  }, [auto, isFinal, playing.index, onNext]);

  useEffect(() => {
    setHistoryOpen(false);
  }, [playing.type, playing.actId]);

  // Space / Enter / → advance. Buttons keep their native keyboard behaviour.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(el.tagName)) return;
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
        e.preventDefault();
        nextRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleStageClick = (e: ReactMouseEvent<HTMLElement>) => {
    const el = e.target as HTMLElement | null;
    if (el && typeof el.closest === 'function' && el.closest('button, a, [data-no-advance]')) return;
    onNext();
  };

  const style = {
    '--cinema-art': `url("${artUrl(`story/act-${act.id}.jpg`)}")`,
  } as CSSProperties;

  const nextLabel = isFinal
    ? playing.type === 'intro'
      ? '完成开场记录'
      : act.id >= 4
        ? '完成第四幕，进入抉择'
        : '提交记录，进入下一幕'
    : '继续';

  return (
    <section
      className={`dialogue-stage cinema-stage ${playing.type} ${speakerClass(last.speaker)}`}
      data-testid="dialogue-stage"
      data-act={act.id}
      data-beat={playing.index}
      onClick={handleStageClick}
      style={style}
    >
      <div className="cinema-bg" aria-hidden="true" />
      <div className="cinema-shade" aria-hidden="true" />
      <div className="cinema-grain" aria-hidden="true" />

      <header className="cinema-bar">
        <div className="cinema-bar-left">
          <span className="cinema-rec"><i /> {playing.type === 'intro' ? '开场记录' : '结幕记录'}</span>
          <b>{act.numeral} · {act.title}</b>
          <span className="cinema-count">{playing.index + 1} / {beats.length}</span>
        </div>
        <div className="cinema-pips" aria-hidden="true">
          {beats.map((_, i) => <i key={i} className={i <= playing.index ? 'on' : ''} />)}
        </div>
        <div className="cinema-bar-actions">
          {playing.index > 0 && (
            <button
              type="button"
              className={`cinema-glass-btn ${historyOpen ? 'on' : ''}`}
              onClick={(e) => {
                e.stopPropagation();
                setHistoryOpen((v) => !v);
              }}
              aria-expanded={historyOpen}
              data-testid="dialogue-history-toggle"
            >
              <History size={15} /> 回看
            </button>
          )}
          <button
            type="button"
            className={`cinema-glass-btn ${auto ? 'on' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              setAuto((v) => !v);
            }}
            aria-pressed={auto}
            data-testid="dialogue-auto"
          >
            {auto ? <Pause size={14} /> : <Play size={14} />} {auto ? '暂停自动' : '自动播放'}
          </button>
          <button
            type="button"
            className="cinema-glass-btn cinema-skip"
            onClick={(e) => {
              e.stopPropagation();
              onSkip();
            }}
            data-testid="dialogue-skip"
          >
            <SkipForward size={15} /> 跳过对话
          </button>
        </div>
      </header>

      {historyOpen && (
        <aside className="cinema-history" data-no-advance data-testid="dialogue-history" onClick={(e) => e.stopPropagation()}>
          <div className="cinema-history-head">
            <span><History size={14} /> 刚才的对话</span>
            <button type="button" className="icon-btn" onClick={() => setHistoryOpen(false)} aria-label="关闭回看">
              <X size={15} />
            </button>
          </div>
          <div className="cinema-history-list">
            {beats.slice(0, playing.index).map((b, i) => (
              <div key={i} className={`cinema-history-line ${speakerClass(b.speaker)}`}>
                <b>{speakerLabel(b.speaker)}</b>
                <p>{b.text}</p>
              </div>
            ))}
          </div>
        </aside>
      )}

      <div className="cinema-opening" key={`open-${playing.type}-${playing.actId}`} aria-hidden="true">
        <span className="cinema-opening-num">{act.numeral}</span>
        <div>
          <small>{playing.type === 'intro' ? 'OPENING RECORD' : 'CLOSING RECORD'}</small>
          <b>{playing.type === 'intro' ? act.title : `${act.title} · 结幕`}</b>
        </div>
      </div>

      <div className="cinema-cast" aria-hidden="true">
        <div className={`cinema-sigil ${speakerClass(last.speaker)}`} key={`sigil-${beatKey}`}>
          <span>{speakerAvatar(last.speaker)}</span>
          <i className="sigil-ring ring-a" />
          <i className="sigil-ring ring-b" />
        </div>
        <div className="cinema-cast-meta">
          <small><Clock size={12} /> {ACT_PLACE[act.id]}</small>
          <b>{speakerLabel(last.speaker)}</b>
        </div>
      </div>

      <div className={`cinema-caption ${last.tone === 'alert' ? 'alert' : ''}`} key={`cap-${beatKey}`}>
        <div className="cinema-caption-meta">
          <span className={`cinema-speaker ${speakerClass(last.speaker)}`}>{speakerLabel(last.speaker)}</span>
          <span>{playing.type === 'intro' ? '开场记录' : '结幕记录'} · {playing.index + 1} / {beats.length}</span>
        </div>
        <p className="cinema-line">{last.text}</p>
        <div className="cinema-caption-foot">
          <span className="cinema-hint"><kbd>空格</kbd> 或点击任意处继续</span>
          <button
            type="button"
            className="cinema-next"
            onClick={(e) => {
              e.stopPropagation();
              onNext();
            }}
            data-testid="dialogue-next"
          >
            {nextLabel} <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <div className="cinema-fade" aria-hidden="true" />
    </section>
  );
}

export default function Story() {
  const { state, markIntroSeen, advanceAct, chooseEnding, clearEndingChoice, toast } = useGame();
  const progress = state.progress;
  const currentAct = STORY_ACTS.find((a) => a.id === progress.act) ?? STORY_ACTS[0];
  const [selectedId, setSelectedId] = useState(progress.act);
  const [playing, setPlaying] = useState<PlayingState | null>(null);
  const [evidenceOpen, setEvidenceOpen] = useState<EvidenceEntry | null>(null);
  const [endingChoice, setEndingChoice] = useState<EndingId | null>(null);
  const [resetChoiceOpen, setResetChoiceOpen] = useState(false);
  const [actBurst, setActBurst] = useState<{ actId: number; key: number } | null>(null);
  const [endingBurst, setEndingBurst] = useState<{ id: EndingId; key: number } | null>(null);

  useEffect(() => {
    setSelectedId(progress.act);
  }, [progress.act]);

  useEffect(() => {
    if (!actBurst) return;
    const timer = window.setTimeout(() => setActBurst(null), 1650);
    return () => window.clearTimeout(timer);
  }, [actBurst]);

  useEffect(() => {
    if (!endingBurst) return;
    const timer = window.setTimeout(() => setEndingBurst(null), 1900);
    return () => window.clearTimeout(timer);
  }, [endingBurst]);

  // Lock background scroll while the cinema stage is open.
  useEffect(() => {
    if (!playing) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [playing]);

  // Auto-play the intro of the current act if it has not been seen yet.
  useEffect(() => {
    if (selectedId === currentAct.id && progress.introSeen < currentAct.id && !playing) {
      setPlaying({ type: 'intro', actId: currentAct.id, index: 0 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, currentAct.id, progress.introSeen]);

  const selectedAct = STORY_ACTS.find((a) => a.id === selectedId) ?? currentAct;
  const isCurrent = selectedAct.id === currentAct.id;
  const isPast = selectedAct.id < currentAct.id;
  const selectedObjectives = useMemo(
    () => (isCurrent ? currentAct.objectives.map((o) => ({ ...o, done: o.check(state), progress: o.progress?.(state) })) : []),
    [isCurrent, currentAct, state],
  );
  const allDone = selectedObjectives.length > 0 && selectedObjectives.every((o) => o.done);
  const doneCount = selectedObjectives.filter((o) => o.done).length;
  const evidenceEntries = progress.evidence.map((id) => EVIDENCE_BY_ID[id]).filter(Boolean);
  const endingDef = progress.ending ? ENDING_BY_ID[progress.ending] : null;
  const playingAct = playing ? STORY_ACTS.find((a) => a.id === playing.actId) ?? currentAct : null;

  const startOutro = () => {
    if (!allDone) {
      toast('还有研究任务没有完成。六间实验室随时开放，先去把它们做完。', 'warn');
      return;
    }
    setPlaying({ type: 'outro', actId: currentAct.id, index: 0 });
    sfx('select');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const finishDialogue = (skipped: boolean) => {
    if (!playing) return;
    const { type, actId } = playing;
    setPlaying(null);
    if (type === 'intro') {
      markIntroSeen(actId);
      sfx('success');
      if (skipped) toast('开场记录已归档。', 'info');
    } else {
      const next = advanceAct();
      sfx('success');
      toast(`新档案已更新：第 ${next} 幕开放。`, 'success');
      setActBurst({ actId: next, key: Date.now() });
      sfx('warp');
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const nextDialogue = () => {
    if (!playing || !playingAct) return;
    const beats = playing.type === 'intro' ? playingAct.intro : playingAct.outro;
    if (playing.index < beats.length - 1) {
      setPlaying({ ...playing, index: playing.index + 1 });
      sfx('tap');
    } else {
      finishDialogue(false);
    }
  };

  const confirmEnding = () => {
    if (!endingChoice) return;
    const chosen = ENDING_BY_ID[endingChoice];
    chooseEnding(endingChoice);
    toast(`结局已写入档案：${chosen.title}。`, 'success');
    sfx('clue');
    setEndingBurst({ id: endingChoice, key: Date.now() });
    setEndingChoice(null);
  };

  const actStatus = (act: StoryAct): 'done' | 'current' | 'upcoming' => {
    if (act.id < currentAct.id) return 'done';
    if (act.id > currentAct.id) return 'upcoming';
    if (progress.ending) return 'done';
    return 'current';
  };

  const burstAct = actBurst ? STORY_ACTS.find((a) => a.id === actBurst.actId) : null;
  const burstEnding = endingBurst ? ENDING_BY_ID[endingBurst.id] : null;

  return (
    <div className="story-page story-v2">
      <header
        className="story-header"
        style={{ '--story-art': `url("${artUrl(`story/act-${currentAct.id}.jpg`)}")` } as CSSProperties}
      >
        <div className="story-header-copy">
          <div className="eyebrow">MAIN ARCHIVE · 五幕主线</div>
          <h1>未完成的答案</h1>
          <p>六间实验室的异常、三份对不上的记录、三个叠在一起的现实，最后都指向同一间从索引里消失的观测站。</p>
        </div>
        <div className="story-progress-summary">
          <span>主线进度</span>
          <b>{progress.ending ? '五幕完成' : `${currentAct.numeral} · ${currentAct.title}`}</b>
          <div className="story-mini-bar">
            {STORY_ACTS.map((a) => {
              const st = actStatus(a);
              return <i key={a.id} className={st} />;
            })}
          </div>
          <small>已体验结局 {progress.endings.length} / 3 · 已归档证据 {progress.evidence.length} / {EVIDENCE_ENTRIES.length}</small>
        </div>
      </header>

      <nav className="story-timeline" aria-label="主线幕次">
        {STORY_ACTS.map((a) => {
          const st = actStatus(a);
          return (
            <button
              key={a.id}
              type="button"
              className={`story-step ${st} ${selectedId === a.id ? 'selected' : ''}`}
              onClick={() => {
                if (playing) {
                  toast('请先完成或跳过当前剧情记录。', 'info');
                  return;
                }
                setSelectedId(a.id);
              }}
              data-testid={`story-step-${a.id}`}
            >
              <span className="story-step-num">{st === 'done' ? <Check size={15} /> : a.id}</span>
              <span className="story-step-text">
                <small>{a.numeral}</small>
                <b>{a.title}</b>
              </span>
              {st === 'upcoming' && <Lock size={13} className="story-step-lock" />}
            </button>
          );
        })}
      </nav>

      {playing && playingAct && createPortal(
        <DialogueStage act={playingAct} playing={playing} onNext={nextDialogue} onSkip={() => finishDialogue(true)} />,
        document.body,
      )}

      {!playing && isCurrent && (
        <div className="story-grid">
          <div className="story-main">
            <section className="panel story-act-panel">
              <div className="story-act-head">
                <div>
                  <div className="eyebrow">{currentAct.numeral} · {currentAct.subtitle}</div>
                  <h2>{currentAct.title}</h2>
                </div>
                <Badge tone={progress.ending ? 'success' : 'accent'}>{progress.ending ? '已结幕' : progress.introSeen >= currentAct.id ? '调查中' : '待接入'}</Badge>
              </div>
              <p className="story-synopsis">{currentAct.synopsis}</p>

              {currentAct.id < 5 && progress.introSeen >= currentAct.id && (
                <>
                  <div className="story-objective-head">
                    <div>
                      <h3>研究任务</h3>
                      <p>不限制完成顺序，也不限制你使用哪间实验室。完成全部任务后即可提交本幕记录，剧情会继续推进。</p>
                    </div>
                    <span className="count-pill">{doneCount} / {selectedObjectives.length}</span>
                  </div>
                  <ProgressBar value={selectedObjectives.length ? doneCount / selectedObjectives.length : 0} color="var(--accent)" label="本幕任务进度" />
                  <div className="story-objectives">
                    {selectedObjectives.map((o) => {
                      const lab = o.lab ? LAB_BY_ID[o.lab] : null;
                      const Icon = o.lab ? LAB_ICONS_MAP[o.lab] : BookOpenText;
                      return (
                        <div key={o.id} className={`story-objective ${o.done ? 'done' : ''}`} data-testid={`objective-${o.id}`}>
                          <span className="story-objective-check">{o.done ? <CheckCircle2 size={21} /> : <Circle size={21} />}</span>
                          <div className="story-objective-body">
                            <b>{o.label} {o.progress && <em>{o.progress}</em>}</b>
                            <p>{o.hint}</p>
                          </div>
                          {o.route && (
                            <Link to={o.route} className={`btn btn-sm ${o.done ? 'btn-ghost' : 'btn-primary'}`}>
                              {lab ? <Icon size={15} /> : <BookOpenText size={15} />}
                              {o.done ? '再去看看' : lab ? `前往${lab.name}` : '前往'}
                            </Link>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <div className="story-submit-row">
                    <button type="button" className="btn btn-ghost" onClick={() => { setPlaying({ type: 'intro', actId: currentAct.id, index: 0 }); sfx('select'); }} data-testid="replay-intro">
                      <Play size={15} /> 回放开场记录
                    </button>
                    <button type="button" className="btn btn-primary btn-lg" disabled={!allDone} onClick={startOutro} data-testid="submit-act">
                      {allDone ? '提交本幕研究记录' : `还有 ${selectedObjectives.length - doneCount} 项研究任务`}
                      {allDone && <ArrowRight size={17} />}
                    </button>
                  </div>
                </>
              )}

              {currentAct.id < 5 && progress.introSeen < currentAct.id && (
                <div className="story-cover">
                  <p>本幕开场记录将自动播放。</p>
                  <button type="button" className="btn btn-primary" onClick={() => setPlaying({ type: 'intro', actId: currentAct.id, index: 0 })}>
                    <Play size={16} /> 播放{currentAct.numeral}开场
                  </button>
                </div>
              )}

              {currentAct.id === 5 && progress.introSeen >= 5 && !endingDef && (
                <div className="ending-chooser" data-testid="ending-chooser">
                  <div className="ending-question">
                    <span className="idea-badge">IDEA</span>
                    <p>“如果一个系统已经知道所有已知答案，它是否还有必要继续研究？”</p>
                  </div>
                  <p className="ending-chooser-lead">
                    下面三套方案说的是研究所接下来怎么运转。哪一套都不轻松，选完之后也都能回来改。
                  </p>
                  <div className="ending-grid">
                    {ENDINGS.map((e) => (
                      <article
                        key={e.id}
                        className="ending-card panel"
                        style={{ '--ending-color': e.color, '--ending-art': `url("${artUrl('story/act-5.jpg')}")` } as CSSProperties}
                        data-testid={`ending-card-${e.id}`}
                      >
                        <div className="ending-card-top">
                          <span className="ending-glyph">{ENDING_GLYPH[e.id]}</span>
                          <Badge tone={progress.endings.includes(e.id) ? 'success' : 'default'}>{progress.endings.includes(e.id) ? '已体验' : e.en}</Badge>
                        </div>
                        <h3>{e.title}</h3>
                        <p className="ending-plain">{e.plain}</p>
                        <p className="ending-thesis">{e.thesis}</p>
                        <p className="ending-desc">{e.description}</p>
                        <div className="ending-tradeoff">
                          <div><b>代价与收益</b><span>{e.benefit}</span></div>
                          <div><b>需要承担</b><span>{e.cost}</span></div>
                        </div>
                        <button type="button" className="btn btn-primary btn-block" onClick={() => setEndingChoice(e.id)} data-testid={`choose-ending-${e.id}`}>
                          选择「{e.title}」 <ArrowRight size={15} />
                        </button>
                      </article>
                    ))}
                  </div>
                </div>
              )}

              {currentAct.id === 5 && endingDef && (
                <div
                  className="ending-result"
                  style={{ '--ending-color': endingDef.color, '--ending-art': `url("${artUrl('story/act-5.jpg')}")` } as CSSProperties}
                  data-testid="ending-result"
                >
                  <div className="ending-result-head">
                    <div className="ending-glyph">{ENDING_GLYPH[endingDef.id]}</div>
                    <div>
                      <div className="eyebrow">结局已归档 · {endingDef.en}</div>
                      <h2>{endingDef.title}</h2>
                      <p className="ending-plain">{endingDef.plain}</p>
                      <p>{endingDef.thesis}</p>
                    </div>
                  </div>
                  <div className="ending-epilogue">
                    {endingDef.epilogue.map((b, i) => (
                      <DialogueLine key={i} beat={b} />
                    ))}
                  </div>
                  <div className="ending-tradeoff two">
                    <div><b>这个选择保留了什么</b><span>{endingDef.benefit}</span></div>
                    <div><b>这个选择需要承担什么</b><span>{endingDef.cost}</span></div>
                  </div>
                  <div className="ending-result-actions">
                    <button type="button" className="btn btn-ghost" onClick={() => setResetChoiceOpen(true)} data-testid="rechoose-ending">
                      <RotateCcw size={15} /> 重新抉择
                    </button>
                    <span className="fine-print">已体验结局：{progress.endings.map((id) => ENDING_BY_ID[id].title).join('、')}（{progress.endings.length} / 3）。换一个方案不会抹掉之前看过的结局。</span>
                  </div>
                </div>
              )}
            </section>

            <section className="panel story-cast">
              <div className="eyebrow">KEY PEOPLE</div>
              <h3>关键人物与系统</h3>
              <div className="cast-grid">
                <div className="cast-card sp-idea"><span className="dlg-avatar">I</span><div><b>IDEA</b><p>研究所的中央系统。三年前为“问题零”而建，任务是弄清新问题怎么产生。它答得上所有已知问题，却算不出下一个真正的新问题会从哪来。</p></div></div>
                <div className="cast-card sp-lin"><span className="dlg-avatar">林</span><div><b>林栖</b><p>值班主管。对“归档噪声”这个说法一直不买账，认定凡事得拿出能核对的证据。也是她提醒你，做错了可以重来。</p></div></div>
                <div className="cast-card sp-gu"><span className="dlg-avatar">顾</span><div><b>顾岚</b><p>第七观测站观测员。第一个提交“系统不可解释事件”报告的人。为了不让任何一个自己替另外两个回答，她走进了 α、β、γ 三个现实。</p></div></div>
              </div>
            </section>
          </div>

          <aside className="story-side">
            <section className="panel evidence-box">
              <div className="evidence-box-head">
                <div>
                  <div className="eyebrow">EVIDENCE ARCHIVE</div>
                  <h3>证据与档案</h3>
                </div>
                <span className="count-pill">{progress.evidence.length} / {EVIDENCE_ENTRIES.length}</span>
              </div>
              <p className="fine-print">调查记录、边栏资料和结局文档都会归到这里，点开能看全文。</p>
              {evidenceEntries.length === 0 ? (
                <div className="lobby-empty">
                  <ScrollText size={22} />
                  <p>还没有归档证据。去实验室做几个关键实验，第一份档案就会出现在这里。</p>
                </div>
              ) : (
                <div className="evidence-box-list">
                  {evidenceEntries.map((ev) => (
                    <button key={ev.id} type="button" className="evidence-row" onClick={() => setEvidenceOpen(ev)} data-testid={`evidence-open-${ev.id}`}>
                      <span className="evidence-row-icon">{ev.level === 'side' ? <FileText size={16} /> : <ScrollText size={16} />}</span>
                      <span className="evidence-row-body">
                        <small>{ev.source}{ev.level === 'side' ? ' · 边栏' : ''}</small>
                        <b>{ev.title}</b>
                        <em>{ev.summary}</em>
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <div className="evidence-locked-note">
                还有 {Math.max(0, EVIDENCE_ENTRIES.length - evidenceEntries.length)} 份档案散落在实验室的角落、高阶导数和别的参数里。
              </div>
            </section>
            <section className="panel story-tip">
              <Sparkles size={18} />
              <div>
                <b>主线怎么推进？</b>
                <p>每一幕的“研究任务”都要你亲自动手做实验或查资料。做完回这里提交记录，结幕剧情会接着放完，然后进下一幕。</p>
              </div>
            </section>
          </aside>
        </div>
      )}

      {!playing && !isCurrent && (
        <div className="story-archive">
          {isPast ? (
            <section className="panel">
              <div className="story-act-head">
                <div>
                  <div className="eyebrow">ARCHIVED ACT · {selectedAct.numeral}</div>
                  <h2>{selectedAct.title}</h2>
                  <p className="story-synopsis">{selectedAct.synopsis}</p>
                </div>
                <button type="button" className="btn btn-primary" onClick={() => setSelectedId(currentAct.id)}>
                  返回当前幕 <ArrowRight size={15} />
                </button>
              </div>
              <div className="archive-dialogue">
                <h3>开场记录</h3>
                {selectedAct.intro.map((b, i) => <DialogueLine key={`i${i}`} beat={b} />)}
                {selectedAct.outro.length > 0 && (
                  <>
                    <h3>结幕记录</h3>
                    {selectedAct.outro.map((b, i) => <DialogueLine key={`o${i}`} beat={b} />)}
                  </>
                )}
              </div>
            </section>
          ) : (
            <section className="panel story-locked">
              <Lock size={26} />
              <div className="eyebrow">尚未到达 · {selectedAct.numeral}</div>
              <h2>{selectedAct.title}</h2>
              <p>这一幕的档案会在前面的研究记录提交后解锁。现在，你可以自由返回任意实验室，或者回到当前幕继续调查。</p>
              <button type="button" className="btn btn-primary" onClick={() => setSelectedId(currentAct.id)}>
                返回当前幕 <ArrowRight size={15} />
              </button>
            </section>
          )}
        </div>
      )}

      {actBurst && burstAct && createPortal(
        <div
          key={actBurst.key}
          className="act-burst"
          style={{ '--burst-art': `url("${artUrl(`story/act-${burstAct.id}.jpg`)}")` } as CSSProperties}
          aria-hidden="true"
        >
          <div className="act-burst-bg" />
          <div className="act-burst-copy">
            <small>ACT {String(burstAct.id).padStart(2, '0')} · NEW RECORD</small>
            <span>{burstAct.numeral}</span>
            <b>{burstAct.title}</b>
            <p>{burstAct.subtitle}</p>
          </div>
        </div>,
        document.body,
      )}

      {endingBurst && burstEnding && createPortal(
        <div
          key={endingBurst.key}
          className="ending-burst"
          style={{ '--burst-color': burstEnding.color, '--burst-art': `url("${artUrl('story/act-5.jpg')}")` } as CSSProperties}
          aria-hidden="true"
        >
          <div className="ending-burst-bg" />
          <div className="ending-burst-glyph">{ENDING_GLYPH[burstEnding.id]}</div>
          <div className="ending-burst-copy">
            <small>ENDING ARCHIVED · 结局已归档</small>
            <b>{burstEnding.title}</b>
            <span>{burstEnding.en}</span>
            <p>{burstEnding.plain}</p>
          </div>
        </div>,
        document.body,
      )}

      <Modal
        open={Boolean(evidenceOpen)}
        onClose={() => setEvidenceOpen(null)}
        size="lg"
        eyebrow={evidenceOpen ? `${evidenceOpen.source} · ${evidenceOpen.level === 'side' ? '边栏档案' : '调查证据'}` : ''}
        title={evidenceOpen?.title}
      >
        {evidenceOpen && (
          <div className="evidence-modal">
            <div className="evidence-modal-tags">
              {evidenceOpen.tags.map((t) => <Badge key={t}>{t}</Badge>)}
            </div>
            <p className="evidence-modal-summary">{evidenceOpen.summary}</p>
            {evidenceOpen.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
            <p className="fine-print">档案编号：{evidenceOpen.id} · 归档于 {LAB_BY_ID[evidenceOpen.lab]?.name}</p>
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(endingChoice)}
        onClose={() => setEndingChoice(null)}
        title={endingChoice ? `选择结局「${ENDING_BY_ID[endingChoice].title}」？` : ''}
        description={
          endingChoice ? (
            <div>
              <p>{ENDING_BY_ID[endingChoice].thesis}</p>
              <p className="fine-print" style={{ marginTop: 10 }}>选择后会写入结局档案并改变 IDEA 在大厅中的状态。你随时可以“重新抉择”，已体验的结局都会保留。</p>
            </div>
          ) : (
            ''
          )
        }
        confirmLabel="确认这个选择"
        onConfirm={confirmEnding}
      />

      <ConfirmModal
        open={resetChoiceOpen}
        onClose={() => setResetChoiceOpen(false)}
        title="重新抉择？"
        description="当前结局会从大厅状态中移除，但已体验结局的收藏记录会保留。你可以重新阅读三种方案并选择另一个。"
        confirmLabel="重新选择"
        onConfirm={() => {
          clearEndingChoice();
          toast('已回到抉择界面，已体验的结局仍保留在档案里。', 'info');
        }}
      />
    </div>
  );
}
