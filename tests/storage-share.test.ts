import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  BACKUP_KEY,
  buildSaveFile,
  createInitialState,
  loadState,
  normalizeState,
  parseSaveFile,
  persistState,
  SAVE_KEY,
} from '../src/core/storage';
import { buildShareUrl, decodeExperimentPayload, encodeExperimentPayload } from '../src/core/share';
import { experimentTemplates } from '../src/core/creator/templates';
import { EVIDENCE_ENTRIES, STORY_ACTS } from '../src/core/story';
import type { GameState } from '../src/core/types';

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

class MemoryStorage {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  clear() {
    this.map.clear();
  }
  getItem(key: string) {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  key(index: number) {
    return Array.from(this.map.keys())[index] ?? null;
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
  setItem(key: string, value: string) {
    this.map.set(key, String(value));
  }
}

beforeEach(() => {
  (globalThis as unknown as { localStorage: Storage }).localStorage = new MemoryStorage() as unknown as Storage;
});
afterEach(() => {
  delete (globalThis as unknown as { localStorage?: Storage }).localStorage;
});

function sampleState(): GameState {
  const state = createInitialState();
  state.profile.name = '林小满';
  state.profile.onboarded = true;
  state.profile.theme = 'dark';
  state.progress.act = 2;
  state.progress.introSeen = 2;
  state.progress.flags['math.boot'] = true;
  state.progress.evidence = [EVIDENCE_ENTRIES[0].id];
  state.progress.xp = 120;
  state.progress.labsVisited = ['math', 'data'];
  state.counters.experiments = 1;
  state.progress.logs = [
    {
      id: 'log_1',
      ts: Date.now(),
      lab: 'math',
      title: '函数观察',
      summary: '观察了 f(x)=x^2',
      result: '对称',
      params: { expr: 'x^2', order: 2 },
    },
  ];
  return state;
}

describe('save file export and import', () => {
  it('builds a versioned save file and parses it back losslessly', () => {
    const state = sampleState();
    const file = buildSaveFile(state);
    expect(file.app).toBe('idea-lab');
    expect(file.kind).toBe('save');
    expect(file.version).toBe(1);
    const parsed = parseSaveFile(JSON.stringify(file));
    expect(parsed.ok).toBe(true);
    expect(parsed.state?.profile.name).toBe('林小满');
    expect(parsed.state?.progress.act).toBe(2);
    expect(parsed.state?.progress.evidence).toEqual([EVIDENCE_ENTRIES[0].id]);
    expect(parsed.state?.progress.logs[0].title).toBe('函数观察');
    expect(parsed.state?.progress.flags['math.boot']).toBe(true);
  });

  it('rejects non-save files and unsupported versions with clear errors', () => {
    expect(parseSaveFile('not json').ok).toBe(false);
    expect(parseSaveFile('{"app":"idea-lab","kind":"save","version":1,"state":{"version":2}}').ok).toBe(false);
    expect(parseSaveFile('{"app":"other","kind":"save","version":1,"state":{}}').ok).toBe(false);
    const file = buildSaveFile(sampleState()) as unknown as { state: { version: number } };
    file.state.version = 99;
    expect(parseSaveFile(JSON.stringify(file)).ok).toBe(false);
  });

  it('normalizes and sanitizes hostile or corrupt save data', () => {
    const state = sampleState();
    const raw = clone(state) as unknown as Record<string, unknown>;
    (raw as { injected?: string }).injected = 'drop me';
    const profile = raw.profile as Record<string, unknown>;
    profile.name = '名'.repeat(40) + '\u0007';
    profile.theme = 'neon';
    profile.onboarded = 'yes';
    const progress = raw.progress as Record<string, unknown>;
    progress.act = 99;
    progress.xp = -500;
    progress.ending = 'blank';
    progress.endings = ['blank', 'unknown-ending'];
    progress.evidence = [EVIDENCE_ENTRIES[0].id, 'ev_fake', 42, EVIDENCE_ENTRIES[0].id];
    progress.labsVisited = ['math', 'unknown', 'math'];
    progress.flags = { good: true, bad: { nested: true }, num: 3, str: 'x'.repeat(300) };
    progress.logs = [
      { id: 'ok', ts: 1, lab: 'math', title: ' 有效日志 ', summary: 'x' },
      { id: 'bad-lab', ts: 1, lab: 'hacker', title: '无效实验室' },
      { id: 'empty-title', ts: 1, lab: 'math', title: '   ' },
      'not-an-object',
    ];
    const normalized = normalizeState(raw)!;
    expect(normalized).toBeTruthy();
    expect('injected' in normalized).toBe(false);
    expect(normalized.profile.name.length).toBe(16);
    expect(normalized.profile.name).not.toContain('\u0007');
    expect(normalized.profile.theme).toBe('system');
    expect(normalized.profile.onboarded).toBe(false);
    expect(normalized.progress.act).toBe(STORY_ACTS.length);
    expect(normalized.progress.xp).toBe(0);
    expect(normalized.progress.ending).toBe('blank');
    expect(normalized.progress.endings).toEqual(['blank']);
    expect(normalized.progress.evidence).toEqual([EVIDENCE_ENTRIES[0].id]);
    expect(normalized.progress.labsVisited).toEqual(['math']);
    expect(normalized.progress.flags.good).toBe(true);
    expect(normalized.progress.flags.bad).toBeUndefined();
    expect(normalized.progress.flags.num).toBe(3);
    expect((normalized.progress.flags.str as string).length).toBe(120);
    expect(normalized.progress.logs).toHaveLength(1);
    expect(normalized.progress.logs[0].title).toBe('有效日志');
    expect(normalizeState({ version: 2 })).toBeNull();
    expect(normalizeState(null)).toBeNull();
    expect(normalizeState('nope')).toBeNull();
  });

  it('keeps valid custom experiments with their remote publishing metadata', () => {
    const base = experimentTemplates[0].build('测试作者');
    const custom = {
      ...base,
      published: true,
      remoteId: 'exp_remote_001',
      editToken: 'secret-edit-token',
      shareUrl: 'https://example.invalid/#/play?id=exp_remote_001',
    };
    const fallback = experimentTemplates[0].build('测试作者');
    const invalid = { ...fallback, id: 'bad', title: '', summary: '', blocks: [] };
    const raw = sampleState() as unknown as { progress: { customExperiments: unknown[] } };
    raw.progress.customExperiments = [custom, invalid, null];
    const normalized = normalizeState(raw)!;
    expect(normalized.progress.customExperiments).toHaveLength(1);
    const kept = normalized.progress.customExperiments[0];
    expect(kept.title).toBe(base.title);
    expect(kept.remoteId).toBe('exp_remote_001');
    expect(kept.editToken).toBe('secret-edit-token');
    expect(kept.published).toBe(true);
    expect(kept.settings.maxTicks).toBe(base.settings.maxTicks);
  });
});

describe('local storage persistence and recovery', () => {
  it('persists primary saves and rolls a valid previous save into the backup key', () => {
    const a = sampleState();
    a.profile.name = '第一版';
    expect(persistState(a)).toBe(true);
    expect(JSON.parse(localStorage.getItem(SAVE_KEY)!).profile.name).toBe('第一版');

    const b = sampleState();
    b.profile.name = '第二版';
    expect(persistState(b)).toBe(true);
    expect(JSON.parse(localStorage.getItem(BACKUP_KEY)!).profile.name).toBe('第一版');
    const loaded = loadState();
    expect(loaded.source).toBe('primary');
    expect(loaded.state.profile.name).toBe('第二版');
  });

  it('recovers from the backup when the primary save is corrupted', () => {
    const a = sampleState();
    a.profile.name = '安全备份';
    persistState(a);
    persistState(a); // backup now holds a valid snapshot
    localStorage.setItem(SAVE_KEY, '{broken json');
    const loaded = loadState();
    expect(loaded.source).toBe('backup');
    expect(loaded.state.profile.name).toBe('安全备份');
    expect(loaded.warning).toBeTruthy();
  });

  it('returns a fresh state without touching storage when nothing is saved', () => {
    const loaded = loadState();
    expect(loaded.source).toBe('new');
    expect(loaded.state.profile.onboarded).toBe(false);
    expect(loaded.state.version).toBe(1);
  });
});

describe('offline share link codec', () => {
  it('round-trips an experiment while stripping private publishing fields', () => {
    const base = experimentTemplates[2].build('分享者');
    const withMeta = { ...base, editToken: 'do-not-share', remoteId: 'exp_secret', published: true } as typeof base & Record<string, unknown>;
    const encoded = encodeExperimentPayload(withMeta);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    const decoded = decodeExperimentPayload(encoded);
    expect(decoded.title).toBe(base.title);
    expect(decoded.blocks).toHaveLength(base.blocks.length);
    expect(decoded.settings).toEqual(base.settings);
    expect('editToken' in decoded).toBe(false);
    expect('remoteId' in decoded).toBe(false);
    expect('published' in decoded).toBe(false);
    expect(encoded).not.toContain('do-not-share');
  });

  it('rejects malformed, tampered and oversized payloads', () => {
    expect(() => decodeExperimentPayload('')).toThrow();
    expect(() => decodeExperimentPayload('!!!not-base64!!!')).toThrow();
    expect(() => decodeExperimentPayload('A'.repeat(20000))).toThrow();
    // Valid base64url of a JSON object that is not an experiment.
    const bogus = Buffer.from(JSON.stringify({ schema: 'nope', version: 1, title: 'x' })).toString('base64url');
    expect(() => decodeExperimentPayload(bogus)).toThrow();
  });

  it('builds remote ID share URLs and local payload URLs', () => {
    const base = experimentTemplates[0].build('分享者');
    (globalThis as unknown as { window: unknown }).window = {
      location: { origin: 'https://idea.example', pathname: '/game/' },
    };
    try {
      expect(buildShareUrl(base, 'exp_abc123')).toBe('https://idea.example/game/#/play?id=exp_abc123');
      const local = buildShareUrl(base);
      expect(local.startsWith('https://idea.example/game/#/play?d=')).toBe(true);
      expect(local).not.toContain('editToken');
      expect(buildShareUrl(null)).toBe('https://idea.example/game/');
    } finally {
      delete (globalThis as unknown as { window?: unknown }).window;
    }
  });
});
