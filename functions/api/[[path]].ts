// Cloudflare Pages Function for /api/*. Thin: config check, then the shared handler over GitHub.
import { handle } from '../../server/api.ts';
import type { Env } from '../../server/auth.ts';
import { githubStore } from '../../server/store.ts';

export const onRequest = async ({ request, env }: { request: Request; env: Env }): Promise<Response> => {
  if (!env.CONTENT_REPO || !env.GITHUB_TOKEN) return Response.json({ error: 'server not configured' }, { status: 500 });
  return handle(request, env, githubStore({ repo: env.CONTENT_REPO, token: env.GITHUB_TOKEN, branch: env.CONTENT_BRANCH }));
};
