export interface Section {
  name: string
  path: string
}

/** Decode, drop empty segments, reject `.`/`..` and bad encoding. */
export function normalizePath(urlPath: string): string | null {
  const segs: string[] = []
  for (const raw of urlPath.split('/')) {
    if (!raw) continue
    let s: string
    try {
      s = decodeURIComponent(raw)
    } catch {
      return null
    }
    if (s === '.' || s === '..' || /[/\\\x00-\x1f]/.test(s)) return null
    segs.push(s)
  }
  return '/' + segs.join('/')
}

/** Content references to try, in order, for a normalised path. */
export function contentCandidates(path: string, routes: Readonly<Record<string, string>>): string[] {
  const route = Object.hasOwn(routes, path) ? routes[path] : undefined
  if (route !== undefined) return [route]
  if (path === '/') return ['index.md']
  const p = path.slice(1)
  return [`${p}.md`, `${p}/index.md`]
}

export function sectionIndex(path: string, sections: readonly Section[]): number {
  let best = -1
  let bestLen = -1
  sections.forEach((s, i) => {
    const hit = s.path === path || (s.path !== '/' && path.startsWith(s.path + '/'))
    if (hit && s.path.length > bestLen) {
      best = i
      bestLen = s.path.length
    }
  })
  return best
}

export function neighbours(sections: readonly Section[], i: number): { prev: number | null; next: number | null } {
  if (i < 0 || i >= sections.length) return { prev: null, next: null }
  return { prev: i > 0 ? i - 1 : null, next: i < sections.length - 1 ? i + 1 : null }
}

/** Carry `issue` and `style` onto internal links unless the href sets them. */
export function withParams(href: string, search: URLSearchParams): string {
  if (!href.startsWith('/') || href.startsWith('//')) return href
  const hashAt = href.indexOf('#')
  const hash = hashAt < 0 ? '' : href.slice(hashAt)
  const rest = hashAt < 0 ? href : href.slice(0, hashAt)
  const qAt = rest.indexOf('?')
  const base = qAt < 0 ? rest : rest.slice(0, qAt)
  const own = new URLSearchParams(qAt < 0 ? '' : rest.slice(qAt + 1))
  for (const k of ['issue', 'style']) {
    const v = search.get(k)
    if (v !== null && !own.has(k)) own.set(k, v)
  }
  const q = own.toString()
  return base + (q ? `?${q}` : '') + hash
}

/** A page you can link to: not a layout, a dated edition, the paper file or a parts file. */
export function isPageFile(path: string): boolean {
  const segs = path.split('/')
  return !path.startsWith('layouts/') && path !== 'paper.md' && !segs.some((s) => s.startsWith('@') || s === 'parts')
}
