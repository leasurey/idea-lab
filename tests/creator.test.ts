import { describe, expect, it } from 'vitest';
import {
  cleanText,
  computeComparison,
  createEngineState,
  EXPERIMENT_LIMITS,
  publicExperiment,
  seriesForOutput,
  setEngineInput,
  stepEngine,
  validateExperiment,
} from '../src/core/creator/engine';
import { createBlankExperiment, createDefaultBlock, curatedExperiments, experimentTemplates } from '../src/core/creator/templates';
import type { ExperimentDef } from '../src/core/creator/types';

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

describe('declarative experiment validation', () => {
  it('accepts all curated experiments and starter templates', () => {
    for (const def of curatedExperiments()) {
      const result = validateExperiment(def);
      expect(result.issues, def.title).toEqual([]);
      expect(result.ok).toBe(true);
    }
    for (const tpl of experimentTemplates) {
      const def = tpl.build('测试作者');
      const result = validateExperiment(def);
      expect(result.issues, tpl.key).toEqual([]);
      expect(result.ok).toBe(true);
      expect(def.author).toBe('测试作者');
    }
  });

  it('rejects missing output, unknown variables, dangerous expressions and invalid limits', () => {
    const base = experimentTemplates[0].build();
    const noOutput = clone(base);
    noOutput.blocks = noOutput.blocks.filter((b) => b.type !== 'output');
    expect(validateExperiment(noOutput).ok).toBe(false);

    const unknownVar = clone(base);
    unknownVar.blocks = [
      { id: 'm1', type: 'math', target: 'rabbits', expression: 'rabbits + ghost' },
      { id: 'o1', type: 'output', title: '曲线', sources: ['rabbits'], display: 'chart' },
    ];
    const unknownResult = validateExperiment(unknownVar);
    expect(unknownResult.ok).toBe(false);
    expect(unknownResult.issues.some((i) => i.message.includes('ghost'))).toBe(true);

    const code = clone(base);
    code.blocks = [
      { id: 'm1', type: 'math', target: 'rabbits', expression: 'alert(1)' },
      { id: 'o1', type: 'output', title: '曲线', sources: ['rabbits'], display: 'chart' },
    ];
    expect(validateExperiment(code).ok).toBe(false);

    const badRange = clone(base);
    const input = badRange.variables.find((v) => v.role === 'input')!;
    input.min = 10;
    input.max = 1;
    const rangeResult = validateExperiment(badRange);
    expect(rangeResult.ok).toBe(false);
    expect(rangeResult.issues.some((i) => i.path.endsWith('.min'))).toBe(true);

    const tooManyTags = clone(base);
    tooManyTags.tags = Array.from({ length: EXPERIMENT_LIMITS.maxTags + 1 }, (_, i) => `tag${i}`);
    expect(validateExperiment(tooManyTags).ok).toBe(false);
  });

  it('sanitizes untrusted fields, deduplicates tags and resolves duplicate variable ids', () => {
    const base = experimentTemplates[1].build();
    const dirty = clone(base) as unknown as Record<string, unknown>;
    dirty.title = '  带控制字符\u0007的标题  ';
    dirty.author = '';
    dirty.tags = ['#测试', '测试', '规则'];
    dirty.createdAt = '2026-01-01T00:00:00.000Z';
    (dirty as { editToken?: string }).editToken = 'should-not-survive';
    const result = validateExperiment(dirty);
    expect(result.ok).toBe(true);
    expect(result.value!.title).toBe('带控制字符的标题');
    expect(result.value!.author).toBe('匿名研究员');
    expect(result.value!.tags).toEqual(['测试', '规则']);
    const publish = publicExperiment(result.value as unknown as Record<string, unknown>);
    expect('editToken' in publish).toBe(false);
    expect('remoteId' in publish).toBe(false);
    expect(publish.title).toBe('带控制字符的标题');
    expect(cleanText('a\u0000b\u000bc\nd\te', 50)).toBe('abc\nd\te');
  });

  it('creates valid, type-specific blank experiments with sensible default blocks', () => {
    for (const type of ['dynamic', 'logic', 'data'] as const) {
      const blank = createBlankExperiment(type, '测试员');
      expect(blank.type).toBe(type);
      const withSummary: ExperimentDef = { ...blank, summary: '空白模板的测试说明。' };
      // A blank experiment starts with a runnable starter rule and an output block.
      expect(validateExperiment(withSummary).issues).toEqual([]);
      if (type === 'data') {
        expect(withSummary.variables.some((v) => v.kind === 'series')).toBe(true);
        expect(withSummary.blocks.some((b) => b.type === 'data')).toBe(true);
      }
      const blockType = type === 'dynamic' ? 'math' : type === 'logic' ? 'logic' : 'data';
      const def: ExperimentDef = {
        ...withSummary,
        blocks: [...withSummary.blocks, createDefaultBlock(blockType, withSummary)],
      };
      const result = validateExperiment(def);
      expect(result.issues, type).toEqual([]);
      expect(result.ok).toBe(true);
      // Once given a summary, the blank template can be published as-is.
      expect(validateExperiment(withSummary).issues.filter((i) => i.path !== 'summary')).toEqual([]);
    }
  });

  it('compares numbers consistently', () => {
    expect(computeComparison(1, '>', 0.5)).toBe(true);
    expect(computeComparison(0.1 + 0.2, '==', 0.3)).toBe(true);
    expect(computeComparison(0.3, '!=', 0.3)).toBe(false);
    expect(computeComparison(3, '<=', 3)).toBe(true);
  });
});

describe('bounded rule engine', () => {
  it('runs the predator-prey template and records numeric history', () => {
    const def = experimentTemplates.find((t) => t.key === 'predator')!.build('测试员');
    let state = createEngineState(def);
    for (let i = 0; i < 80; i++) state = stepEngine(state);
    expect(state.tick).toBe(80);
    expect(state.status).not.toBe('error');
    expect(state.history.rabbits).toHaveLength(81);
    expect(state.history.foxes).toHaveLength(81);
    expect(state.history.rabbits.every((v) => Number.isFinite(v) && v >= 0)).toBe(true);
    const rabbitVar = def.variables.find((v) => v.id === 'rabbits')!;
    expect(Math.max(...state.history.rabbits)).toBeLessThanOrEqual(rabbitVar.max);
    expect(state.events.length).toBeGreaterThan(0);
  });

  it('clamps live inputs, keeps series outputs in range and stops safely at max ticks', () => {
    const def = experimentTemplates.find((t) => t.key === 'smoothed' || t.key === 'smoother')!.build('测试员');
    const input = def.variables.find((v) => v.role === 'input')!;
    let state = createEngineState(def);
    state = setEngineInput(state, input.id, input.max + 100);
    expect(state.vars[input.id]).toBe(input.max);
    state = setEngineInput(state, input.id, input.min - 100);
    expect(state.vars[input.id]).toBe(input.min);
    const untouched = state;
    expect(setEngineInput(state, 'not_a_var', 1)).toBe(untouched);

    for (let i = 0; i < def.settings.maxTicks; i++) state = stepEngine(state);
    expect(state.tick).toBe(def.settings.maxTicks);
    expect(state.status).toBe('finished');
    const after = stepEngine(state);
    expect(after).toBe(state);

    const outputSeries = def.variables.find((v) => v.kind === 'series')!;
    const series = seriesForOutput(state, outputSeries.id);
    expect(Array.isArray(series)).toBe(true);
    expect(series.length).toBeLessThanOrEqual(EXPERIMENT_LIMITS.maxSeriesLength);
  });

  it('evaluates logic and event blocks from the threshold template', () => {
    const def = experimentTemplates.find((t) => t.key === 'threshold')!.build('测试员');
    let state = createEngineState(def);
    for (let i = 0; i < 60; i++) state = stepEngine(state);
    expect(state.status).not.toBe('error');
    expect(Object.keys(state.vars).length).toBeGreaterThan(0);
    // Output readout data comes from history or series.
    const outputBlock = def.blocks.find((b) => b.type === 'output');
    expect(outputBlock).toBeDefined();
    if (outputBlock && outputBlock.type === 'output') {
      for (const source of outputBlock.sources) {
        expect(Array.isArray(seriesForOutput(state, source))).toBe(true);
      }
    }
  });
});
