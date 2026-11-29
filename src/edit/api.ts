import type { Rights } from '../permissions.ts';

export class ApiError extends Error {
  constructor(public status: number, public body: unknown) {
    super((body as { error?: string } | null)?.error ?? `request failed: ${status}`);
  }
}

export interface Me { sub: string; claims: string[]; rights?: Rights; canCreate?: boolean }
export interface SaveFile { path: string; text: string; baseSha: string | null }
export interface Published { commit?: string; carried: string[]; skipped: { path: string; reason: string }[]; dryRun?: boolean }
export type Api = ReturnType<typeof createApi>;

export function createApi(token: string, f: typeof fetch = fetch) {
  async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await f(path, { ...init, headers: { ...(init.headers as Record<string, string>), authorization: `Bearer ${token}` } });
    const body: unknown = await res.json().catch(() => null);
    if (!res.ok) throw new ApiError(res.status, body);
    return body as T;
  }
  const post = (body: unknown) =>
    ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) satisfies RequestInit;
  const q = (o: Record<string, string>) => new URLSearchParams(o).toString();
  return {
    me: (path: string) => call<Me>(`/api/me?${q({ path })}`),
    file: (path: string) => call<{ text: string; sha: string }>(`/api/file?${q({ path })}`),
    save: (files: SaveFile[]) => call<{ commit: string; files: { path: string; sha: string }[] }>('/api/save', post({ files })),
    upload: (page: string, slug: string, blob: Blob) =>
      call<{ path: string }>(`/api/upload?${q({ page, slug })}`, { method: 'POST', headers: { 'content-type': blob.type }, body: blob }),
    publish: (path: string) => call<Published>('/api/publish', post({ path })),
    pages: () => call<{ pages: string[] }>('/api/pages').then((r) => r.pages),
  };
}
