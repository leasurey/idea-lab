import { describe, expect, it } from 'vitest';
import { nextGuideStep } from '../src/core/guide';
import { createInitialState } from '../src/core/storage';
import type { GameState, LabId } from '../src/core/types';

function stateWith(patch: {
  act?: number;
  flags?: Record<string, boolean>;
  labs?: LabId[];
  ending?: GameState['progress']['ending'];
}): GameState {
  const state = createInitialState();
  state.progress.act = patch.act ?? 1;
  state.progress.flags = { ...(patch.flags ?? {}) };
  state.progress.labsVisited = patch.labs ?? [];
  state.progress.ending = patch.ending ?? null;
  return state;
}

describe('plain-language guide ("不会点？")', () => {
  it('walks act 1 from the first click to submitting the record', () => {
    const fresh = nextGuideStep(stateWith({}));
    expect(fresh.key).toBe('a1-math');
    expect(fresh.to).toBe('/lab/math?tab=function');
    expect(fresh.plain.join('')).toContain('记录本次观察');

    const afterMath = nextGuideStep(stateWith({ flags: { 'math.boot': true }, labs: ['math'] }));
    expect(afterMath.key).toBe('a1-explore');
    expect(afterMath.to).toBe('/lab/reality');

    const exploreDone = nextGuideStep(stateWith({ flags: { 'math.boot': true }, labs: ['math', 'reality'] }));
    expect(exploreDone.key).toBe('a1-submit');
    expect(exploreDone.to).toBe('/story');
  });

  it('walks act 2 through data, chaos, network and submission with deep links', () => {
    const base = { act: 2 };
    expect(nextGuideStep(stateWith(base))).toMatchObject({ key: 'a2-data', to: '/lab/data?tab=archive' });
    expect(nextGuideStep(stateWith({ ...base, flags: { 'data.anomaly': true } }))).toMatchObject({
      key: 'a2-chaos',
      to: '/lab/math?tab=chaos',
    });
    expect(
      nextGuideStep(stateWith({ ...base, flags: { 'data.anomaly': true, 'math.chaos': true } })),
    ).toMatchObject({ key: 'a2-network', to: '/lab/network?tab=missions' });
    expect(
      nextGuideStep(
        stateWith({ ...base, flags: { 'data.anomaly': true, 'math.chaos': true, 'network.fault': true } }),
      ),
    ).toMatchObject({ key: 'a2-submit', to: '/story' });
  });

  it('walks act 3 through structure, cognition, network and submission', () => {
    const base = { act: 3 };
    expect(nextGuideStep(stateWith(base))).toMatchObject({ key: 'a3-data', to: '/lab/data?tab=structure' });
    expect(nextGuideStep(stateWith({ ...base, flags: { 'data.reconstruct': true } }))).toMatchObject({
      key: 'a3-cognition',
      to: '/lab/cognition',
    });
    expect(
      nextGuideStep(stateWith({ ...base, flags: { 'data.reconstruct': true, 'cognition.analysis': true } })),
    ).toMatchObject({ key: 'a3-network', to: '/lab/network?tab=missions' });
    expect(
      nextGuideStep(
        stateWith({ ...base, flags: { 'data.reconstruct': true, 'cognition.analysis': true, 'network.trace': true } }),
      ),
    ).toMatchObject({ key: 'a3-submit', to: '/story' });
  });

  it('walks act 4 from the light puzzle to the 7-4-9 terminal and submission', () => {
    const base = { act: 4 };
    expect(nextGuideStep(stateWith(base))).toMatchObject({ key: 'a4-clue1', to: '/lab/reality' });
    const c1 = nextGuideStep(stateWith({ ...base, flags: { 'reality.clue.1': true } }));
    expect(c1.key).toBe('a4-clue2');
    expect(c1.plain.join('')).toContain('β');
    const c12 = nextGuideStep(stateWith({ ...base, flags: { 'reality.clue.1': true, 'reality.clue.2': true } }));
    expect(c12.key).toBe('a4-clue3');
    expect(c12.plain.join('')).toContain('γ');
    const all = nextGuideStep(
      stateWith({ ...base, flags: { 'reality.clue.1': true, 'reality.clue.2': true, 'reality.clue.3': true } }),
    );
    expect(all.key).toBe('a4-terminal');
    expect(all.plain.join('')).toContain('7、4、9');
    const solved = nextGuideStep(
      stateWith({
        ...base,
        flags: { 'reality.clue.1': true, 'reality.clue.2': true, 'reality.clue.3': true, 'reality.solved': true },
      }),
    );
    expect(solved).toMatchObject({ key: 'a4-submit', to: '/story' });
  });

  it('finishes with the ending choice and then suggests open-ended play', () => {
    expect(nextGuideStep(stateWith({ act: 5 }))).toMatchObject({ key: 'final-choice', to: '/story' });
    const after = nextGuideStep(stateWith({ act: 5, ending: 'blank' }));
    expect(after.key).toBe('after-ending');
    expect(after.to).toBe('/lab/workshop');
    expect(after.plain.join('')).toContain('自由创造工坊');
  });

  it('every step has a non-empty plain explanation, badge and in-app route', () => {
    const samples: GameState[] = [
      stateWith({}),
      stateWith({ flags: { 'math.boot': true }, labs: ['math'] }),
      stateWith({ act: 2 }),
      stateWith({ act: 3 }),
      stateWith({ act: 4 }),
      stateWith({ act: 5 }),
      stateWith({ act: 5, ending: 'archive' }),
    ];
    for (const s of samples) {
      const step = nextGuideStep(s);
      expect(step.badge.length).toBeGreaterThan(0);
      expect(step.title.length).toBeGreaterThan(0);
      expect(step.plain.length).toBeGreaterThan(0);
      expect(step.plain.every((line) => line.trim().length > 4)).toBe(true);
      expect(step.actionLabel.length).toBeGreaterThan(0);
      expect(step.to.startsWith('/')).toBe(true);
      if (step.secondaryTo) expect(step.secondaryTo.startsWith('/')).toBe(true);
    }
  });
});
