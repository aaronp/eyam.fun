/**
 * The playground's stand-in for the editor API: everyone is admin, reads fall back to the sample content
 * served at /content/, and saves and uploads live in an overlay kept in sessionStorage. Nothing reaches disk.
 */
import { ApiError, type Api, type Published, type SaveFile } from '../edit/api.ts';
import { isPageFile } from '../routes.ts';
import type { ContentSource } from '../sources.ts';

export interface Overlay { files: Record<string, string>; images: Record<string, string> }

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

async function sha(text: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function dataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${blob.type};base64,${btoa(bin)}`;
}

const folderOf = (file: string) => file.split('/').slice(0, -1).join('/');

export function memoryApi(o: { storage: Storage; fetch?: typeof fetch; key?: string; samples?: readonly string[] }) {
  const key = o.key ?? 'eyam-playground';
  const f = o.fetch ?? fetch;
  const empty = (): Overlay => ({ files: {}, images: {} });
  let overlay: Overlay = (() => {
    try {
      const v = JSON.parse(o.storage.getItem(key) ?? 'null') as Overlay | null;
      return v && typeof v.files === 'object' && typeof v.images === 'object' ? v : empty();
    } catch { return empty(); }
  })();

  /** Persist `next` first; only then make it the overlay, so a full store leaves everything as it was. */
  const commit = (next: Overlay) => {
    try { o.storage.setItem(key, JSON.stringify(next)); } catch { throw new ApiError(507, { error: 'playground storage full' }); }
    overlay = next;
  };

  async function current(path: string): Promise<string | null> {
    if (Object.hasOwn(overlay.files, path)) return overlay.files[path]!;
    const res = await f(`/content/${path.split('/').map(encodeURIComponent).join('/')}`);
    if (!res.ok || res.headers.get('content-type')?.startsWith('text/html')) return null; // SPA fallback = missing
    return res.text();
  }

  const api: Api = {
    me: async () => ({ sub: 'playground', claims: ['role:admin'], rights: { layout: true, edit: true }, canCreate: true }),
    file: async (path) => {
      const text = await current(path);
      if (text === null) throw new ApiError(404, { error: 'not found', path });
      return { text, sha: await sha(text) };
    },
    save: async (files: SaveFile[]) => {
      for (const s of files) {
        const text = await current(s.path);
        if ((text === null ? null : await sha(text)) !== s.baseSha) throw new ApiError(409, { error: 'changed since you opened it', path: s.path });
      }
      commit({ ...overlay, files: { ...overlay.files, ...Object.fromEntries(files.map((s) => [s.path, s.text])) } });
      return { commit: 'playground', files: await Promise.all(files.map(async (s) => ({ path: s.path, sha: await sha(s.text) }))) };
    },
    upload: async (page, slug, blob) => {
      const ext = EXT[blob.type];
      if (!ext) throw new ApiError(415, { error: 'unsupported image type' });
      const dir = folderOf(page);
      let n = 1, path: string;
      do path = `${dir ? `${dir}/` : ''}images/${slug}-${n++}.${ext}`; while (Object.hasOwn(overlay.images, path));
      commit({ ...overlay, images: { ...overlay.images, [path]: await dataUrl(blob) } });
      return { path };
    },
    publish: async (path): Promise<Published> => ({ carried: [path], skipped: [], dryRun: true }),
    pages: async () => [...new Set([...(o.samples ?? []), ...Object.keys(overlay.files)])].filter((p) => p.endsWith('.md') && isPageFile(p)).sort(),
  };

  return {
    api,
    /** Rendering source: reads as `base`, but uploaded images resolve to their data URLs. */
    source: (base: ContentSource): ContentSource => ({
      get: (path, tag) => base.get(path, tag),
      url: (path, tag) => (Object.hasOwn(overlay.images, path) ? overlay.images[path]! : base.url(path, tag)),
    }),
    overlay: (): Overlay => overlay,
    reset: (): void => { o.storage.removeItem(key); overlay = empty(); },
  };
}
