import type { ExperimentDef, PublicExperimentMeta } from './creator/types';
import { publicExperiment, validateExperiment } from './creator/engine';

const API_BASE = ((import.meta.env.VITE_API_BASE as string | undefined) ?? '').replace(/\/+$/, '');

export class ShareError extends Error {
  status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.name = 'ShareError';
    this.status = status;
  }
}

let healthCache: { value: boolean; ts: number } | null = null;

export async function checkApi(force = false): Promise<boolean> {
  if (!force && healthCache && Date.now() - healthCache.ts < 15000) return healthCache.value;
  try {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 2000);
    const res = await fetch(`${API_BASE}/api/health`, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    window.clearTimeout(timer);
    if (!res.ok) throw new Error('not ok');
    const data = (await res.json()) as { ok?: boolean; service?: string };
    const value = data.ok === true && data.service === 'idea-lab-api';
    healthCache = { value, ts: Date.now() };
    return value;
  } catch {
    healthCache = { value: false, ts: Date.now() };
    return false;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers ?? {}) },
    });
  } catch {
    throw new ShareError('无法连接到分享服务，请检查网络或稍后再试。');
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* ignore non-json */
  }
  if (!res.ok) {
    const msg =
      typeof data === 'object' && data !== null && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `请求失败（${res.status}）`;
    throw new ShareError(msg, res.status);
  }
  return data as T;
}

/* ------------------------------ Link encoding ------------------------------ */

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(text: string): Uint8Array {
  const normalized = text.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export const MAX_SHARE_PAYLOAD = 16000;

export function encodeExperimentPayload(def: ExperimentDef): string {
  const pub = publicExperiment(def as unknown as Record<string, unknown>);
  const json = JSON.stringify(pub);
  return bytesToBase64Url(new TextEncoder().encode(json));
}

export function decodeExperimentPayload(encoded: string): ExperimentDef {
  if (!encoded || typeof encoded !== 'string') throw new Error('分享链接缺少实验数据');
  if (encoded.length > MAX_SHARE_PAYLOAD) throw new Error('分享链接过长，无法安全载入');
  if (!/^[A-Za-z0-9_-]+$/.test(encoded)) throw new Error('分享数据格式无效');
  let json: string;
  try {
    json = new TextDecoder().decode(base64UrlToBytes(encoded));
  } catch {
    throw new Error('分享数据已损坏');
  }
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new Error('分享数据不是有效的 JSON');
  }
  const result = validateExperiment(raw, { requireOutput: true });
  if (!result.ok || !result.value) {
    throw new Error(result.issues[0]?.message ?? '分享的实验未通过安全校验');
  }
  return result.value;
}

export function buildShareUrl(def: ExperimentDef | null, remoteId?: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  // Remote-published experiments are referenced by ID so updates and withdrawal take effect.
  if (remoteId) return `${base}#/play?id=${encodeURIComponent(remoteId)}`;
  if (!def) return base;
  return `${base}#/play?d=${encodeExperimentPayload(def)}`;
}

/* --------------------------------- REST API --------------------------------- */

export interface RemoteExperiment extends PublicExperimentMeta {
  definition: ExperimentDef;
  definitionVersion?: number;
}

export interface RemoteMeta {
  id: string;
  title: string;
  summary: string;
  author: string;
  type: ExperimentDef['type'];
  tags: string[];
  createdAt: string;
  updatedAt: string;
  favorites: number;
  runs: number;
  status: 'visible' | 'hidden' | 'removed';
}

export async function publishRemote(def: ExperimentDef, creatorId: string): Promise<{ id: string; editToken: string }> {
  return request('/api/experiments', {
    method: 'POST',
    headers: { 'x-creator-id': creatorId },
    body: JSON.stringify({ experiment: publicExperiment(def as unknown as Record<string, unknown>) }),
  });
}

export async function updateRemote(id: string, def: ExperimentDef, editToken: string): Promise<{ ok: true; updatedAt: string }> {
  return request(`/api/experiments/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'x-edit-token': editToken },
    body: JSON.stringify({ experiment: publicExperiment(def as unknown as Record<string, unknown>) }),
  });
}

export async function deleteRemote(id: string, editToken: string): Promise<{ ok: true }> {
  return request(`/api/experiments/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { 'x-edit-token': editToken },
  });
}

export async function fetchPublicExperiments(sort: 'new' | 'popular' = 'new'): Promise<RemoteExperiment[]> {
  const data = await request<{ experiments: RemoteExperiment[] }>(`/api/experiments?sort=${sort}&limit=60`);
  return data.experiments;
}

export async function fetchRemoteExperiment(id: string): Promise<RemoteExperiment> {
  const data = await request<{ experiment: RemoteExperiment }>(`/api/experiments/${encodeURIComponent(id)}`);
  return data.experiment;
}

export async function favoriteRemote(id: string, clientId: string, on: boolean): Promise<{ favorites: number; on: boolean }> {
  return request(`/api/experiments/${encodeURIComponent(id)}/favorite`, {
    method: 'POST',
    headers: { 'x-client-id': clientId },
    body: JSON.stringify({ on }),
  });
}

export async function reportRemote(
  id: string,
  reason: string,
  detail: string,
  clientId: string,
): Promise<{ reports: number; hidden: boolean }> {
  return request(`/api/experiments/${encodeURIComponent(id)}/report`, {
    method: 'POST',
    headers: { 'x-client-id': clientId },
    body: JSON.stringify({ reason, detail }),
  });
}

export async function recordRemoteRun(id: string): Promise<void> {
  try {
    await request(`/api/experiments/${encodeURIComponent(id)}/run`, { method: 'POST' });
  } catch {
    /* non-critical */
  }
}

export async function adminList(token: string): Promise<{ experiments: RemoteExperiment[]; reports: AdminReport[] }> {
  return request('/api/admin/experiments', { headers: { 'x-admin-token': token } });
}

export async function adminSetStatus(token: string, id: string, status: 'visible' | 'hidden' | 'removed'): Promise<{ ok: true }> {
  return request(`/api/admin/experiments/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'x-admin-token': token },
    body: JSON.stringify({ status }),
  });
}

export async function adminDelete(token: string, id: string): Promise<{ ok: true }> {
  return request(`/api/admin/experiments/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { 'x-admin-token': token },
  });
}

export interface AdminReport {
  id: string;
  experimentId: string;
  experimentTitle: string;
  reason: string;
  detail: string;
  createdAt: string;
  reporter: string;
  status: string;
}

export function getApiBase(): string {
  return API_BASE;
}
