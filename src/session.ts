const KEY = 'eyam-token';

/** Reads `#token=…` from the hash, remembers it, and returns the hash without it; otherwise the stored token. */
export function takeToken(hash: string, store: Storage): { token: string | null; hash: string } {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const token = params.get('token');
  if (token) {
    store.setItem(KEY, token);
    params.delete('token');
    const rest = params.toString();
    return { token, hash: rest ? `#${rest}` : '' };
  }
  return { token: store.getItem(KEY), hash };
}

export const signInHref = (returnTo: string): string =>
  `${import.meta.env?.VITE_SIGNIN_URL ?? '/api/dev-login'}?return=${encodeURIComponent(returnTo)}`;
