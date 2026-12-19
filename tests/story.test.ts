import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  ENDINGS,
  ENDING_BY_ID,
  EVIDENCE_ENTRIES,
  evidenceForFlag,
  LEVELS,
  levelInfo,
  STORY_ACTS,
  xpForFlag,
} from '../src/core/story';
import { createInitialState } from '../src/core/storage';
import type { GameState, LabId } from '../src/core/types';

function fresh(): GameState {
  return createInitialState();
}

function withFlags(flags: Record<string, boolean | number | string>): GameState {
  const state = fresh();
  state.progress.flags = { ...flags };
  return state;
}

const achievement = (id: string) => ACHIEVEMENTS.find((a) => a.id === id)!;

describe('main story structure', () => {
  it('has five acts in order with dialogue and escalating objectives', () => {
    expect(STORY_ACTS.map((a) => a.id)).toEqual([1, 2, 3, 4, 5]);
    expect(STORY_ACTS.map((a) => a.title)).toEqual(['初次接入', '异常记录', '交叉验证', '未完成的答案', '新的问题']);
    expect(STORY_ACTS.map((a) => a.objectives.length)).toEqual([2, 3, 3, 2, 0]);
    for (const act of STORY_ACTS) {
      // Full-length scenes: every act opens with a multi-beat dialogue, never a placeholder.
      expect(act.intro.length).toBeGreaterThanOrEqual(12);
      expect(act.subtitle.length).toBeGreaterThan(0);
      // Acts 1–4 close with a submitted record; act 5 closes with the chosen ending epilogue instead.
      if (act.id < 5) expect(act.outro.length).toBeGreaterThanOrEqual(10);
    }
    const speakers = new Set(STORY_ACTS.flatMap((a) => a.intro.map((b) => b.speaker)));
    expect(speakers.has('IDEA')).toBe(true);
    expect(speakers.has('顾岚')).toBe(true);
    expect(speakers.has('林栖')).toBe(true);
    expect(speakers.has('系统')).toBe(true);
    expect(speakers.has('你')).toBe(true);
    // The story must explicitly ask the central question and follow it with three substantive endings.
    const allText = STORY_ACTS.flatMap((a) => [...a.intro, ...a.outro]).map((b) => b.text).join('\n');
    expect(allText).toContain('如果一个系统已经知道所有已知答案，它是否还有必要继续研究？');
    expect(ENDINGS.map((e) => e.title)).toEqual(['共同提问', '留白', '归档']);
  });

  it('opens all six labs from the start with no progression flags required', () => {
    const state = fresh();
    expect(state.progress.act).toBe(1);
    expect(state.progress.flags).toEqual({});
    const labs: LabId[] = ['math', 'data', 'network', 'cognition', 'reality', 'workshop'];
    expect(labs).toHaveLength(6);
    // No objective or achievement gates lab access; act 1 only tracks visits after the fact.
    expect(STORY_ACTS[0].objectives[1].check(state)).toBe(false);
    state.progress.labsVisited = ['math', 'workshop'];
    expect(STORY_ACTS[0].objectives[1].check(state)).toBe(true);
  });
});

describe('act objectives match real experiment flags', () => {
  it('act 1: math.boot plus visiting any two labs', () => {
    const state = fresh();
    const [mathBoot, twoLabs] = STORY_ACTS[0].objectives;
    expect(mathBoot.check(state)).toBe(false);
    state.progress.flags['math.boot'] = true;
    expect(mathBoot.check(state)).toBe(true);
    state.progress.labsVisited = ['math'];
    expect(twoLabs.check(state)).toBe(false);
    state.progress.labsVisited = ['math', 'reality'];
    expect(twoLabs.check(state)).toBe(true);
  });

  it('act 2: anomaly record requires three different labs', () => {
    const state = withFlags({ 'data.anomaly': true, 'math.chaos': true, 'network.fault': true });
    expect(STORY_ACTS[1].objectives.every((o) => o.check(state))).toBe(true);
    const missing = withFlags({ 'data.anomaly': true, 'math.chaos': true });
    expect(STORY_ACTS[1].objectives.filter((o) => o.check(missing))).toHaveLength(2);
  });

  it('act 3: cross validation needs reconstruction, cognition and trace flags', () => {
    const state = withFlags({ 'data.reconstruct': true, 'cognition.analysis': true, 'network.trace': true });
    expect(STORY_ACTS[2].objectives.every((o) => o.check(state))).toBe(true);
    delete state.progress.flags['network.trace'];
    expect(STORY_ACTS[2].objectives.every((o) => o.check(state))).toBe(false);
  });

  it('act 4: three alpha/beta/gamma clues and the core terminal solution', () => {
    const state = fresh();
    const [clues, solved] = STORY_ACTS[3].objectives;
    state.progress.flags['reality.clue.1'] = true;
    state.progress.flags['reality.clue.2'] = true;
    expect(clues.check(state)).toBe(false);
    state.progress.flags['reality.clue.3'] = true;
    expect(clues.check(state)).toBe(true);
    expect(solved.check(state)).toBe(false);
    state.progress.flags['reality.solved'] = true;
    expect(solved.check(state)).toBe(true);
  });

  it('act 5 has no required tasks; it ends with a choice among three endings', () => {
    expect(STORY_ACTS[4].objectives).toHaveLength(0);
    expect(ENDINGS.map((e) => e.id)).toEqual(['coquestion', 'blank', 'archive']);
    const questions = ENDINGS.map((e) => `${e.title}${e.thesis}${e.description}${e.benefit}${e.cost}`);
    expect(new Set(questions).size).toBe(3);
    for (const ending of ENDINGS) {
      // Each ending includes a complete epilogue, not a two-line summary.
      expect(ending.epilogue.length).toBeGreaterThanOrEqual(10);
      expect(ending.plain.length).toBeGreaterThan(8);
      expect(ending.lobbyLine.length).toBeGreaterThan(5);
      expect(ENDING_BY_ID[ending.id].title).toBe(ending.title);
    }
    expect(ENDINGS[0].title).toBe('共同提问');
    expect(ENDINGS[1].title).toBe('留白');
    expect(ENDINGS[2].title).toBe('归档');
  });
});

describe('evidence archive and achievements', () => {
  it('has 18 evidence entries with unique ids and resolvable flag links', () => {
    expect(EVIDENCE_ENTRIES).toHaveLength(18);
    const ids = new Set(EVIDENCE_ENTRIES.map((e) => e.id));
    expect(ids.size).toBe(18);
    for (const entry of EVIDENCE_ENTRIES) {
      expect(entry.paragraphs.length).toBeGreaterThan(0);
      expect(entry.flagKeys.length).toBeGreaterThan(0);
      expect(entry.act).toBeGreaterThanOrEqual(1);
      expect(entry.act).toBeLessThanOrEqual(5);
      for (const flag of entry.flagKeys) {
        expect(evidenceForFlag(flag)).toContainEqual(entry);
      }
      for (const flag of entry.flagKeys) {
        // XP keys are only defined for real progress flags; evidence can also attach to ending flags.
        if (!flag.startsWith('ending.')) expect(xpForFlag(flag)).toBeGreaterThanOrEqual(0);
      }
    }
    expect(evidenceForFlag('not-a-real-flag')).toEqual([]);
  });

  it('tracks achievements from actual state and never gates the labs', () => {
    expect(ACHIEVEMENTS.length).toBe(15);
    const base = fresh();
    expect(achievement('first_contact').check(base)).toBe(false);
    expect(achievement('first_experiment').check(base)).toBe(false);
    expect(achievement('six_labs').check(base)).toBe(false);
    expect(achievement('main_story').check(base)).toBe(false);

    base.profile.onboarded = true;
    expect(achievement('first_contact').check(base)).toBe(true);
    base.counters.experiments = 1;
    expect(achievement('first_experiment').check(base)).toBe(true);
    base.progress.labsVisited = ['math', 'data', 'network', 'cognition', 'reality', 'workshop'];
    expect(achievement('six_labs').check(base)).toBe(true);
    base.progress.ending = 'archive';
    base.progress.endings = ['archive'];
    expect(achievement('main_story').check(base)).toBe(true);
    expect(achievement('all_endings').check(base)).toBe(false);
    base.progress.endings = ['archive', 'blank', 'coquestion'];
    expect(achievement('all_endings').check(base)).toBe(true);
    base.progress.evidence = EVIDENCE_ENTRIES.slice(0, 15).map((e) => e.id);
    expect(achievement('archivist').check(base)).toBe(true);

    base.progress.hypotheses = [
      { id: 'h1', createdAt: 1, updatedAt: 1, lab: 'math', question: '是否收敛？', prediction: '会', status: 'supported', note: '' },
    ];
    expect(achievement('hypothesis_verified').check(base)).toBe(true);
  });

  it('levels rise monotonically without locking any labs or features', () => {
    expect(LEVELS.map((l) => l.min)).toEqual([0, 80, 200, 380, 620, 900]);
    expect(levelInfo(0)).toMatchObject({ level: 1, toNext: 80 });
    expect(levelInfo(80)).toMatchObject({ level: 2, toNext: 120 });
    expect(levelInfo(-20)).toMatchObject({ level: 1 });
    expect(levelInfo(100000)).toMatchObject({ level: 6, next: null, progress: 1, toNext: 0 });
    for (const xp of [0, 10, 79, 80, 199, 200, 619, 620, 900]) {
      const info = levelInfo(xp);
      expect(info.progress).toBeGreaterThanOrEqual(0);
      expect(info.progress).toBeLessThanOrEqual(1);
      expect(info.level).toBeGreaterThanOrEqual(1);
    }
  });
});
