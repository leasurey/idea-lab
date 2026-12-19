import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpenText,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  FileText,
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
import { Badge, ProgressBar, Tabs } from '../components/ui';
import { sfx } from '../core/audio';
import { playSceneFx } from '../core/scenefx';
import { LAB_ICONS_MAP } from '../components/labIcons';

interface PlayingState {
  type: 'intro' | 'outro';
  actId: number;
  index: number;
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
  if (speaker === '系统') return '⌘';
  return '你';
}

function DialogueLine({ beat, active }: { beat: DialogueBeat; active?: boolean }) {
  return (
    <div className={`dlg-line ${speakerClass(beat.speaker)} ${active ? 'active' : ''} ${beat.tone === 'alert' ? 'alert' : ''}`}>
      <span className="dlg-avatar">{speakerAvatar(beat.speaker)}</span>
      <div className="dlg-bubble">
        <b>{beat.speaker === '你' ? '研究员（你）' : beat.speaker}</b>
        <p>{beat.text}</p>
      </div>
    </div>
  );
}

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
  const shown = beats.slice(0, playing.index + 1);
  const last = shown[shown.length - 1];
  const isFinal = playing.index >= beats.length - 1;
  const scrollRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const [auto, setAuto] = useState(false);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [playing.index]);

  // Optional auto-advance so the player can sit back and listen.
  useEffect(() => {
    if (!auto || isFinal) return;
    const timer = window.setTimeout(() => onNext(), 4200);
    return () => window.clearTimeout(timer);
  }, [auto, isFinal, playing.index, onNext]);

  return (
    <section className={`dialogue-stage ${playing.type === 'outro' ? 'outro' : 'intro'}`} data-testid="dialogue-stage">
      <div className="dialogue-head">
        <div>
          <div className="eyebrow">
            {act.numeral} · {playing.type === 'intro' ? '开场记录' : '结幕记录'} · {playing.index + 1} / {beats.length}
          </div>
          <h2>{act.title}</h2>
        </div>
        <div className="dialogue-head-actions">
          <button
            type="button"
            className={`btn btn-ghost btn-sm ${auto ? 'active' : ''}`}
            onClick={() => setAuto((v) => !v)}
            aria-pressed={auto}
            data-testid="dialogue-auto"
          >
            {auto ? <Pause size={14} /> : <Play size={14} />} {auto ? '暂停自动播放' : '自动播放'}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onSkip} data-testid="dialogue-skip">
            <SkipForward size={15} /> 跳过对话
          </button>
        </div>
      </div>
      <div className="dialogue-stage-bg" aria-hidden="true">
        <span className="stage-orb" />
      </div>
      <div className="dialogue-transcript" ref={scrollRef} aria-live="polite">
        {shown.length > 1 && (
          <div className="dialogue-history-toggle" aria-hidden="true">
            已显示 {shown.length - 1} 条先前记录
          </div>
        )}
        {shown.map((b, i) => (
          <DialogueLine key={`${playing.type}-${playing.actId}-${i}`} beat={b} active={i === shown.length - 1} />
        ))}
        <div ref={endRef} />
      </div>
      <div className="dialogue-foot">
        <div className="dialogue-current">
          <span className={`dlg-mini-avatar ${speakerClass(last.speaker)}`}>{speakerAvatar(last.speaker)}</span>
          <div>
            <b>{last.speaker === '你' ? '研究员（你）' : last.speaker}</b>
            <p>{isFinal ? '本段记录已到末尾。' : auto ? '正在自动播放，也可以随时点“继续”看下一句。' : '点击“继续”显示下一句，也可以打开“自动播放”。'}</p>
          </div>
        </div>
        <button type="button" className="btn btn-primary btn-lg" onClick={onNext} data-testid="dialogue-next">
          {isFinal ? (playing.type === 'intro' ? '完成开场记录' : act.id >= 4 ? '完成第四幕，进入抉择' : '提交记录，进入下一幕') : '继续'}
          <ChevronRight size={17} />
        </button>
      </div>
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

  useEffect(() => {
    setSelectedId(progress.act);
  }, [progress.act]);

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
      const nextAct = STORY_ACTS.find((a) => a.id === next);
      if (nextAct) {
        playSceneFx({
          eyebrow: `ACT 0${next} · NEW RECORD`,
          title: `${nextAct.numeral} · ${nextAct.title}`,
          sub: nextAct.subtitle,
          tone: 'act',
          accent: '#a78bfa',
          duration: 1300,
        });
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
    playSceneFx({
      eyebrow: 'ENDING ARCHIVED · 结局已归档',
      title: chosen.title,
      sub: chosen.thesis,
      tone: 'ending',
      accent: chosen.color,
      duration: 1600,
    });
    setEndingChoice(null);
  };

  const actStatus = (act: StoryAct): 'done' | 'current' | 'upcoming' => {
    if (act.id < currentAct.id) return 'done';
    if (act.id > currentAct.id) return 'upcoming';
    if (progress.ending) return 'done';
    return 'current';
  };

  return (
    <div className="story-page">
      <header className="story-header">
        <div>
          <div className="eyebrow">MAIN ARCHIVE · 五幕主线</div>
          <h1>未完成的答案</h1>
          <p>IDEA 研究所的异常不是孤立故障。六间实验室、三份互相矛盾的记录、三个重叠的现实，都在指向同一个空白的位置。</p>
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

      {playing && playingAct && (
        <DialogueStage act={playingAct} playing={playing} onNext={nextDialogue} onSkip={() => finishDialogue(true)} />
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
                    你不需要直接回答“是”或“否”。下面三种方案描述的是研究所接下来怎样运行。它们各有代价，也都可以被回看和重新选择。
                  </p>
                  <div className="ending-grid">
                    {ENDINGS.map((e) => (
                      <article key={e.id} className="ending-card panel" style={{ ['--ending-color' as string]: e.color }} data-testid={`ending-card-${e.id}`}>
                        <div className="ending-card-top">
                          <span className="ending-glyph">{{ coquestion: '问', blank: '白', archive: '档' }[e.id]}</span>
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
                <div className="ending-result" style={{ ['--ending-color' as string]: endingDef.color }} data-testid="ending-result">
                  <div className="ending-result-head">
                    <div className="ending-glyph">{{ coquestion: '问', blank: '白', archive: '档' }[endingDef.id]}</div>
                    <div>
                      <div className="eyebrow">结局已归档 · {endingDef.en}</div>
                      <h2>{endingDef.title}</h2>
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
                    <span className="fine-print">已体验结局：{progress.endings.map((id) => ENDING_BY_ID[id].title).join('、')}（{progress.endings.length} / 3）。你可以回看其他方案，所有已体验的结局都会保留在档案中。</span>
                  </div>
                </div>
              )}
            </section>

            <section className="panel story-cast">
              <div className="eyebrow">KEY PEOPLE</div>
              <h3>关键人物与系统</h3>
              <div className="cast-grid">
                <div className="cast-card sp-idea"><span className="dlg-avatar">I</span><div><b>IDEA</b><p>研究所的中央智能系统。三年前为“问题零”而建：研究一个新问题如何产生。它知道所有已知答案，却不知道怎样问出一个真正的新问题。</p></div></div>
                <div className="cast-card sp-lin"><span className="dlg-avatar">林</span><div><b>林栖</b><p>值班主管。对 IDEA 的“归档噪声”解释保持怀疑，坚持任何结论都要有可核对的证据；也是那个提醒你“做错可以重来”的人。</p></div></div>
                <div className="cast-card sp-gu"><span className="dlg-avatar">顾</span><div><b>顾岚</b><p>第七观测站常驻观测员，第一个提交“系统不可解释事件”的人。为了不让任何一版自己替另外两版回答，她走进了 α、β、γ 三个现实。</p></div></div>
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
              <p className="fine-print">调查报告、边栏资料与多结局文档都会自动归档在这里。点击查看全文。</p>
              {evidenceEntries.length === 0 ? (
                <div className="lobby-empty">
                  <ScrollText size={22} />
                  <p>还没有归档证据。去实验室完成关键实验，第一份档案就会出现在这里。</p>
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
                还有 {Math.max(0, EVIDENCE_ENTRIES.length - evidenceEntries.length)} 份档案散落在实验室的边角、高阶导数和故障场景里。
              </div>
            </section>
            <section className="panel story-tip">
              <Sparkles size={18} />
              <div>
                <b>剧情如何推进？</b>
                <p>不靠反复点击文本。每一幕的“研究任务”都要求你亲自完成真实实验或调查；完成后回到这里提交记录，才会进入下一幕。</p>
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
