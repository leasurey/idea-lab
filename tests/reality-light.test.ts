import { describe, expect, it } from 'vitest';
import {
  LIGHT_MIRRORS,
  LIGHT_SOLUTION,
  LIGHT_START,
  reflectDir,
  traceLight,
  type Dir,
  type MirrorId,
  type MirrorSlash,
} from '../src/core/reality/light';

describe('α observation-room light puzzle', () => {
  it('starts unsolved and is solved by turning each mirror once', () => {
    const before = traceLight(LIGHT_START);
    expect(before.solved).toBe(false);

    const after = traceLight(LIGHT_SOLUTION);
    expect(after.solved).toBe(true);
    expect(after.exitDir).toBe('D');
    // Emitter → A(1.5,2.5) → B(1.5,0.5) → C(3.5,0.5) → below the lens in column 3
    expect(after.points).toHaveLength(5);
    expect(after.points[1]).toEqual({ x: 1.5, y: 2.5 });
    expect(after.points[2]).toEqual({ x: 1.5, y: 0.5 });
    expect(after.points[3]).toEqual({ x: 3.5, y: 0.5 });
    expect(after.points[4].x).toBeCloseTo(3.5, 5);
    expect(after.points[4].y).toBeGreaterThan(5);
  });

  it('has exactly one solved orientation among all 8 combinations', () => {
    const ids: MirrorId[] = ['A', 'B', 'C'];
    const slashes: MirrorSlash[] = ['/', '\\'];
    const solvedCombos: string[] = [];
    for (const a of slashes) {
      for (const b of slashes) {
        for (const c of slashes) {
          const combo = { A: a, B: b, C: c };
          const result = traceLight(combo);
          expect(result.points.length).toBeGreaterThanOrEqual(2);
          expect(result.points.length).toBeLessThanOrEqual(14);
          if (result.solved) solvedCombos.push(ids.map((id) => `${id}:${combo[id]}`).join(','));
        }
      }
    }
    expect(solvedCombos).toEqual(['A:/,B:/,C:\\']);
    expect(LIGHT_MIRRORS.map((m) => m.id)).toEqual(['A', 'B', 'C']);
  });

  it('one click on a single mirror from the start is never enough', () => {
    for (const id of ['A', 'B', 'C'] as const) {
      const next = { ...LIGHT_START, [id]: LIGHT_START[id] === '/' ? '\\' : '/' };
      expect(traceLight(next).solved).toBe(false);
    }
  });

  it('reflecting twice across the same diagonal returns the original direction', () => {
    for (const slash of ['/', '\\'] as const) {
      for (const dir of ['R', 'D', 'L', 'U'] as Dir[]) {
        expect(reflectDir(reflectDir(dir, slash), slash)).toBe(dir);
      }
    }
    expect(reflectDir('R', '/')).toBe('U');
    expect(reflectDir('U', '/')).toBe('R');
    expect(reflectDir('R', '\\')).toBe('D');
    expect(reflectDir('D', '\\')).toBe('R');
  });
});
