import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';
import { devRoutes, signDev, verify, type Env } from './auth.ts';

const dev: Env = { DEV_AUTH: '1' };
const get = (path: string, token?: string) =>
  new Request(`http://x${path}`, token ? { headers: { authorization: `Bearer ${token}` } } : {});
const mint = async (as: string, env: Env = dev) => {
  const res = (await devRoutes(get(`/api/dev-login?as=${as}&return=/news`), env))!;
  return res.headers.get('location')!.split('#token=')[1];
};
const jwk = async (env: Env) => (await (await devRoutes(get('/api/dev-jwks'), env))!.json()).keys[0];

test('dev-login token verifies with claims', async () => {
  const v = await verify(get('/', await mint('admin')), dev);
  assert.equal(v?.sub, 'dev-admin');
  assert.ok(v?.claims.has('role:admin'));
  assert.ok(v?.claims.has('sub:dev-admin'));
  assert.ok(!v?.claims.has('aud:eyam-fun'));
  const c = await verify(get('/', await mint('category:carnival')), dev);
  assert.ok(c?.claims.has('category:carnival'));
});

test('redirect shape and jwks', async () => {
  const res = (await devRoutes(get('/api/dev-login?as=editor&return=/news'), dev))!;
  assert.equal(res.status, 302);
  assert.ok(res.headers.get('location')!.startsWith('/news#token='));
  assert.equal((await jwk(dev)).kty, 'RSA');
  assert.equal((await jwk(dev)).d, undefined);
});

test('bad tokens verify to null', async () => {
  await jwk(dev);
  assert.equal(await verify(get('/'), dev), null);
  assert.equal(await verify(get('/', 'garbage'), dev), null);
  assert.equal(await verify(new Request('http://x', { headers: { authorization: 'Basic abc' } }), dev), null);
  const b = (o: object) => btoa(JSON.stringify(o)).replace(/=/g, '');
  const none = `${b({ alg: 'none' })}.${b({ sub: 's', aud: 'eyam-fun', exp: 9999999999 })}.`;
  assert.equal(await verify(get('/', none), dev), null);
  const { privateKey } = await generateKeyPair('RS256');
  const other = (aud: string, exp: string | number, sub = 's') =>
    new SignJWT({ role: 'admin' }).setProtectedHeader({ alg: 'RS256' }).setSubject(sub).setAudience(aud).setExpirationTime(exp).sign(privateKey);
  assert.equal(await verify(get('/', await other('eyam-fun', '1h')), dev), null); // wrong key
  assert.equal(await verify(get('/', await mint('admin')), { DEV_AUTH: '1', AUTH_AUDIENCE: 'other' }), null);
});

test('expired and sub-less tokens rejected (dev key)', async () => {
  const ok = await signDev({ role: 'admin' }, 's', 'eyam-fun', '1h');
  assert.ok(await verify(get('/', ok), dev));
  assert.equal(await verify(get('/', await signDev({}, 's', 'eyam-fun', '-1h')), dev), null);
  assert.equal(await verify(get('/', await signDev({}, undefined, 'eyam-fun', '1h')), dev), null);
  assert.equal(await verify(get('/', await signDev({}, 's', 'other', '1h')), dev), null);
});

test('no verifier configured -> null; devRoutes off without DEV_AUTH', async () => {
  const t = await mint('admin');
  assert.equal(await verify(get('/', t), {}), null);
  assert.equal(await devRoutes(get('/api/dev-jwks'), {}), null);
  assert.equal(await devRoutes(get('/api/dev-login?as=admin&return=/'), { DEV_AUTH: '0' }), null);
  assert.equal(await devRoutes(get('/api/other'), dev), null);
});

test('return and as validation', async () => {
  for (const r of ['//evil.example', '/\\evil', 'http://evil', '', '/a#b', '/a\r', '/a\r\nX: y'])
    assert.equal((await devRoutes(get(`/api/dev-login?as=admin&return=${encodeURIComponent(r)}`), dev))!.status, 400, r);
  assert.equal((await devRoutes(get('/api/dev-login?as=category:a%20b&return=/'), dev))!.status, 400);
  assert.equal((await devRoutes(get('/api/dev-login?as=root&return=/'), dev))!.status, 400);
});

test('login page escapes reflected values', async () => {
  const res = (await devRoutes(get('/api/dev-login?return=/a%22%3E%3Cscript%3Ex%3C/script%3E'), dev))!;
  const html = await res.text();
  assert.equal(res.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.ok(!html.includes('<script>x'));
  assert.ok(html.includes('as=admin'));
});

test('production: WELIVE_JWKS_URL verifies its own keys and rejects dev-minted tokens', async () => {
  const { privateKey, publicKey } = await generateKeyPair('RS256');
  const jwks = { keys: [{ ...(await exportJWK(publicKey)), alg: 'RS256', kid: 'k1' }] };
  const real = globalThis.fetch;
  globalThis.fetch = (async (u: string | URL | Request) =>
    String(u instanceof Request ? u.url : u) === 'https://id.example/jwks' ? Response.json(jwks) : new Response(null, { status: 404 })) as typeof fetch;
  try {
    const prod: Env = { WELIVE_JWKS_URL: 'https://id.example/jwks' };
    const tok = await new SignJWT({ role: 'editor' }).setProtectedHeader({ alg: 'RS256', kid: 'k1' }).setSubject('u1').setAudience('eyam-fun').setExpirationTime('1h').sign(privateKey);
    const v = await verify(get('/', tok), prod);
    assert.equal(v?.sub, 'u1');
    assert.ok(v?.claims.has('role:editor'));
    assert.equal(await verify(get('/', await signDev({ role: 'admin' }, 's', 'eyam-fun', '1h')), prod), null);
  } finally {
    globalThis.fetch = real;
  }
});
