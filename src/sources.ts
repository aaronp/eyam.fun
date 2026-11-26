export interface ContentSource {
  get(path: string, tag?: string): Promise<string | null>;
  url(path: string, tag?: string): string;
}

const enc = (p: string) => p.split('/').map(encodeURIComponent).join('/');

async function fetchText(url: string): Promise<string | null> {
  const res = await fetch(url);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`fetch ${url} failed: ${res.status}`);
  // SPA hosts answer missing files with index.html and status 200
  if (res.headers.get('content-type')?.startsWith('text/html') && !url.endsWith('.html')) return null;
  return res.text();
}

function make(url: (path: string, tag?: string) => string): ContentSource {
  return { url, get: (path, tag) => fetchText(url(path, tag)) };
}

export function localSource(dir: string): ContentSource {
  const base = dir.replace(/\/+$/, '');
  return make((path, tag) => `${base}/${tag && tag !== 'live' ? `@${enc(tag)}/` : ''}${enc(path)}`);
}

export function githubSource(owner: string, repo: string, subdir = ''): ContentSource {
  const sub = subdir.replace(/^\/+|\/+$/g, '');
  return make(
    (path, tag) =>
      `https://raw.githubusercontent.com/${enc(owner)}/${enc(repo)}/${enc(tag ?? 'HEAD')}/${sub ? `${enc(sub)}/` : ''}${enc(path)}`,
  );
}

export function memorySource(files: Readonly<Record<string, string>>): ContentSource {
  const key = (path: string, tag?: string) => (tag && tag !== 'live' ? `@${tag}/${path}` : path);
  return {
    url: (path, tag) => `mem:/${key(path, tag)}`,
    get: async (path, tag) => {
      const k = key(path, tag);
      return Object.hasOwn(files, k) ? files[k]! : null;
    },
  };
}

export function parseSourceSpec(spec: string): { spec: string; recorded?: string } {
  const at = spec.lastIndexOf('@');
  if (at < 0 || at < spec.lastIndexOf('/')) return { spec };
  return { spec: spec.slice(0, at), recorded: spec.slice(at + 1) };
}

export function createSource(spec: string): ContentSource {
  if (spec.startsWith('local:')) return localSource(spec.slice(6));
  if (spec.startsWith('github:')) {
    const [owner, repo, ...sub] = spec.slice(7).split('/');
    if (!owner || !repo) throw new Error(`github source needs owner/repo: ${spec}`);
    return githubSource(owner, repo, sub.join('/'));
  }
  throw new Error(`unknown source: ${spec}`);
}
