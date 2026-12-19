import { LAB_BY_ID } from './labs';
import type { LabId } from './types';

export interface SceneFxPayload {
  id: number;
  eyebrow: string;
  title: string;
  sub?: string;
  tone?: 'dive' | 'act' | 'ending';
  accent?: string;
  duration?: number;
}

type Listener = (fx: SceneFxPayload) => void;
const listeners = new Set<Listener>();
let seq = 0;

/** Trigger a full-screen, non-blocking cinematic card (route dives, act changes, endings). */
export function playSceneFx(input: Omit<SceneFxPayload, 'id'>): void {
  const fx: SceneFxPayload = { ...input, id: ++seq };
  listeners.forEach((listener) => listener(fx));
}

export function subscribeSceneFx(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function sceneFxForPath(pathname: string): Omit<SceneFxPayload, 'id'> | null {
  const labMatch = pathname.match(/^\/lab\/(\w+)/);
  if (labMatch && labMatch[1] in LAB_BY_ID) {
    const meta = LAB_BY_ID[labMatch[1] as LabId];
    return {
      eyebrow: `LAB ${meta.number} · ${meta.en}`,
      title: meta.name,
      sub: meta.tagline,
      tone: 'dive',
      accent: meta.accent,
      duration: 820,
    };
  }
  if (pathname === '/') {
    return { eyebrow: 'RETURN TO BASE', title: '研究所大厅', sub: '六间实验室，随时都能进去', tone: 'dive', accent: '#6aa6ff', duration: 720 };
  }
  if (pathname.startsWith('/story')) {
    return { eyebrow: 'MAIN ARCHIVE', title: '主线档案', sub: '《未完成的答案》', tone: 'dive', accent: '#a78bfa', duration: 760 };
  }
  if (pathname.startsWith('/gallery')) {
    return { eyebrow: 'PUBLIC GALLERY', title: '实验广场', sub: '看看别人做了什么好玩的实验', tone: 'dive', accent: '#38bdf8', duration: 760 };
  }
  if (pathname.startsWith('/profile')) {
    return { eyebrow: 'RESEARCHER FILE', title: '研究员档案', sub: '你的记录、收藏与设置', tone: 'dive', accent: '#30c27a', duration: 760 };
  }
  if (pathname.startsWith('/play')) {
    return { eyebrow: 'SHARED EXPERIMENT', title: '共享实验', sub: '正在载入安全规则引擎', tone: 'dive', accent: '#38bdf8', duration: 760 };
  }
  return null;
}
