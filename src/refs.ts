export interface Ref { source?: string; path: string; tag?: string }

export function parseRef(ref: string): Ref {
  const out: Ref = { path: ref };
  const c = ref.indexOf(':');
  if (c > 0 && /^[a-z][\w-]*$/.test(ref.slice(0, c))) {
    out.source = ref.slice(0, c);
    out.path = ref.slice(c + 1);
  }
  const at = out.path.lastIndexOf('@');
  if (at > out.path.lastIndexOf('/') && at < out.path.length - 1) {
    out.tag = out.path.slice(at + 1);
    out.path = out.path.slice(0, at);
  }
  return out;
}

export function resolvePath(fromFile: string, p: string): string {
  const parts = p.startsWith('/') ? [] : fromFile.split('/').slice(0, -1);
  for (const seg of p.split('/')) {
    if (seg === '..') {
      if (!parts.length) throw new Error(`path outside content root: ${p}`);
      parts.pop();
    } else if (seg && seg !== '.') parts.push(seg);
  }
  return parts.join('/');
}

export interface PinContext { issue?: string; pagePin?: string; recorded: Readonly<Record<string, string | undefined>> }

/** undefined = head */
export function versionFor(source: string, tag: string | undefined, ctx: PinContext): string | undefined {
  if (tag === 'latest') return undefined;
  if (tag) return tag;
  if (source === 'main') {
    const v = ctx.pagePin ?? ctx.issue ?? 'live';
    return v === 'latest' ? undefined : v;
  }
  return ctx.recorded[source] ?? 'live';
}
