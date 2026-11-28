import type { BudgetStatus, ByokSettings, DogmaticonRecord } from './types';

const BYOK_STORAGE_KEY = 'dogmaticon.byok.v1';
const TOKENS_STORAGE_KEY = 'dogmaticon.recordTokens.v1';

export function loadByokSettings(): ByokSettings {
  try {
    const raw = localStorage.getItem(BYOK_STORAGE_KEY);
    if (!raw) return { apiKey: '', baseUrl: '', model: '' };
    const parsed = JSON.parse(raw);
    return {
      apiKey: String(parsed?.apiKey || ''),
      baseUrl: String(parsed?.baseUrl || ''),
      model: String(parsed?.model || ''),
    };
  } catch {
    return { apiKey: '', baseUrl: '', model: '' };
  }
}

export function saveByokSettings(settings: ByokSettings): void {
  try {
    if (!settings.apiKey.trim()) {
      localStorage.removeItem(BYOK_STORAGE_KEY);
      return;
    }
    localStorage.setItem(BYOK_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function getRecordToken(slug: string): string {
  try {
    const map = JSON.parse(localStorage.getItem(TOKENS_STORAGE_KEY) || '{}');
    return String(map?.[slug] || '');
  } catch {
    return '';
  }
}

export function saveRecordToken(slug: string, token: string): void {
  if (!slug || !token) return;
  try {
    const map = JSON.parse(localStorage.getItem(TOKENS_STORAGE_KEY) || '{}');
    map[slug] = token;
    localStorage.setItem(TOKENS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

function buildHeaders(byok: ByokSettings, recordToken?: string): HeadersInit {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (byok.apiKey.trim()) {
    headers['X-Dogmaticon-Api-Key'] = byok.apiKey.trim();
    if (byok.baseUrl.trim()) headers['X-Dogmaticon-Base-Url'] = byok.baseUrl.trim();
    if (byok.model.trim()) headers['X-Dogmaticon-Model'] = byok.model.trim();
  }
  if (recordToken) {
    headers['X-Dogmaticon-Record-Token'] = recordToken;
  }
  return headers;
}

async function parseApiJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(String((data as { error?: string })?.error || `Request failed (HTTP ${res.status}).`));
  }
  return data as T;
}

export async function fetchBudget(): Promise<BudgetStatus> {
  const res = await fetch('/api/budget');
  return parseApiJson<BudgetStatus>(res);
}

export async function fetchGallery(category = 'all'): Promise<{ items: DogmaticonRecord[]; total: number }> {
  const qs = category && category !== 'all' ? `?category=${encodeURIComponent(category)}` : '';
  const res = await fetch(`/api/gallery${qs}`);
  return parseApiJson(res);
}

export async function fetchRecord(slug: string): Promise<{ record: DogmaticonRecord; canManageVisibility: boolean }> {
  const token = getRecordToken(slug);
  const res = await fetch(`/api/records/${encodeURIComponent(slug)}`, {
    headers: token ? { 'X-Dogmaticon-Record-Token': token } : undefined,
  });
  return parseApiJson(res);
}

export async function postSwap(
  body: {
    url?: string;
    text?: string;
    author?: string;
    targetFramework: string;
    generateArt?: boolean;
    imageDataUrl?: string;
    visibility: 'private' | 'public';
  },
  byok: ByokSettings,
): Promise<{
  record: DogmaticonRecord;
  accessToken: string;
  shareUrl: string | null;
}> {
  const res = await fetch('/api/swap', {
    method: 'POST',
    headers: buildHeaders(byok),
    body: JSON.stringify(body),
  });
  const data = await parseApiJson<{
    record: DogmaticonRecord;
    accessToken: string;
    shareUrl: string | null;
  }>(res);
  saveRecordToken(data.record.slug, data.accessToken);
  return data;
}

export async function postXray(
  body: {
    url?: string;
    text?: string;
    author?: string;
    work?: string;
    context?: string;
    imageDataUrl?: string;
    visibility: 'private' | 'public';
  },
  byok: ByokSettings,
): Promise<{
  record: DogmaticonRecord;
  accessToken: string;
  shareUrl: string | null;
  formalEngineRecord: unknown;
}> {
  const res = await fetch('/api/xray', {
    method: 'POST',
    headers: buildHeaders(byok),
    body: JSON.stringify(body),
  });
  const data = await parseApiJson<{
    record: DogmaticonRecord;
    accessToken: string;
    shareUrl: string | null;
    formalEngineRecord: unknown;
  }>(res);
  saveRecordToken(data.record.slug, data.accessToken);
  return data;
}

export async function postCrucible(
  body: {
    dilemma: string;
    lensIds: string[];
    visibility: 'private' | 'public';
  },
  byok: ByokSettings,
): Promise<{
  record: DogmaticonRecord;
  accessToken: string;
  shareUrl: string | null;
}> {
  const res = await fetch('/api/crucible', {
    method: 'POST',
    headers: buildHeaders(byok),
    body: JSON.stringify(body),
  });
  const data = await parseApiJson<{
    record: DogmaticonRecord;
    accessToken: string;
    shareUrl: string | null;
  }>(res);
  saveRecordToken(data.record.slug, data.accessToken);
  return data;
}

export async function patchVisibility(
  slug: string,
  visibility: 'private' | 'public',
): Promise<{ slug: string; visibility: 'private' | 'public'; shareUrl: string | null }> {
  const token = getRecordToken(slug);
  const res = await fetch(`/api/records/${encodeURIComponent(slug)}/visibility`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'X-Dogmaticon-Record-Token': token } : {}),
    },
    body: JSON.stringify({ visibility }),
  });
  return parseApiJson(res);
}
