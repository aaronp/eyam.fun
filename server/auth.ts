import { SignJWT, createRemoteJWKSet, exportJWK, generateKeyPair, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { claimSet } from '../src/permissions.ts';

export interface Env {
  GITHUB_TOKEN?: string; CONTENT_REPO?: string; CONTENT_BRANCH?: string;
  WELIVE_JWKS_URL?: string; AUTH_AUDIENCE?: string; ADMIN_CLAIM?: string;
  DEV_AUTH?: string; LOCAL?: string;
}

const REGISTERED = ['iss', 'aud', 'exp', 'nbf', 'iat', 'jti'];
const audience = (env: Env) => env.AUTH_AUDIENCE ?? 'eyam-fun';

// Dev key: generated once per process, lazily. Never persisted.
let devKeys: ReturnType<typeof generateKeyPair> | undefined;
const devKey = () => (devKeys ??= generateKeyPair('RS256'));

// One remote JWKS per URL (jose caches fetched keys inside the set).
const remotes = new Map<string, JWTVerifyGetKey>();
function remote(url: string): JWTVerifyGetKey {
  let r = remotes.get(url);
  if (!r) remotes.set(url, (r = createRemoteJWKSet(new URL(url))));
  return r;
}

/** Dev only: mint a token with the in-process key. `exp` is a jose time string or epoch seconds. */
export async function signDev(claims: Record<string, unknown>, sub: string | undefined, aud: string, exp: string | number): Promise<string> {
  const j = new SignJWT(claims).setProtectedHeader({ alg: 'RS256' }).setAudience(aud).setIssuedAt().setExpirationTime(exp);
  if (sub !== undefined) j.setSubject(sub);
  return j.sign((await devKey()).privateKey);
}

/** Never throws: any failure is null. */
export async function verify(req: Request, env: Env): Promise<{ sub: string; claims: Set<string> } | null> {
  try {
    const m = /^Bearer ([^\s]+)$/.exec(req.headers.get('authorization') ?? '');
    if (!m) return null;
    let key: JWTVerifyGetKey | Awaited<ReturnType<typeof generateKeyPair>>['publicKey'];
    if (env.DEV_AUTH === '1') key = (await devKey()).publicKey;
    else if (env.WELIVE_JWKS_URL) key = remote(env.WELIVE_JWKS_URL);
    else return null;
    const opts = { algorithms: ['RS256'], audience: audience(env), requiredClaims: ['sub', 'exp'] };
    const { payload } = await jwtVerify(m[1]!, key as JWTVerifyGetKey, opts);
    if (typeof payload.sub !== 'string' || !payload.sub) return null;
    const rest = Object.fromEntries(Object.entries(payload).filter(([k]) => !REGISTERED.includes(k)));
    return { sub: payload.sub, claims: claimSet(rest) };
  } catch {
    return null;
  }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// Same-origin path only: one leading '/', no '//' or '/\', no whitespace/control chars, no '#'.
const safeReturn = (r: string | null): r is string => r !== null && /^\/(?![/\\])[^\s\x00-\x1f\x7f#]*$/.test(r);
const bad = (msg: string) => new Response(msg, { status: 400 });

export async function devRoutes(req: Request, env: Env): Promise<Response | null> {
  if (env.DEV_AUTH !== '1') return null;
  const url = new URL(req.url);
  if (req.method !== 'GET') return null;
  if (url.pathname === '/api/dev-jwks') {
    const jwk = await exportJWK((await devKey()).publicKey);
    return Response.json({ keys: [{ ...jwk, alg: 'RS256', use: 'sig' }] });
  }
  if (url.pathname !== '/api/dev-login') return null;

  const ret = url.searchParams.get('return');
  if (!safeReturn(ret)) return bad('bad return');
  const category = url.searchParams.get('category');
  const as = category !== null ? `category:${category}` : url.searchParams.get('as');

  if (as === null) {
    const q = `return=${encodeURIComponent(ret)}`;
    const r = esc(ret);
    return new Response(
      `<!doctype html><meta charset="utf-8"><title>Dev sign-in</title>
<h1>Dev sign-in</h1>
<ul><li><a href="?as=admin&amp;${esc(q)}">admin</a></li>
<li><a href="?as=editor&amp;${esc(q)}">editor</a></li></ul>
<form method="get"><label>category <input name="category" pattern="[\\w-]{1,40}" required></label>
<input type="hidden" name="return" value="${r}"><button>Sign in</button></form>`,
      { headers: { 'content-type': 'text/html; charset=utf-8' } },
    );
  }

  let claims: Record<string, string>;
  if (as === 'admin' || as === 'editor') claims = { role: as };
  else if (as.startsWith('category:') && /^[\w-]{1,40}$/.test(as.slice(9))) claims = { category: as.slice(9) };
  else return bad('bad as');
  const jwt = await signDev(claims, `dev-${as}`, audience(env), '8h');
  return new Response(null, { status: 302, headers: { location: `${ret}#token=${jwt}` } });
}
