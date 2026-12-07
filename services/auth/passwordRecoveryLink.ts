export type PasswordRecoveryLink = {
  accessToken?: string;
  refreshToken?: string;
  code?: string;
  type?: string;
};

export function parsePasswordRecoveryLink(rawUrl: string): PasswordRecoveryLink | null {
  try {
    const url = new URL(rawUrl);
    const isResetRoute =
      url.protocol === 'kambago:' &&
      ((url.hostname === 'reset-password' && ['', '/'].includes(url.pathname)) ||
        (url.hostname === '' && url.pathname === '/reset-password'));
    if (!isResetRoute) return null;

    const params = new URLSearchParams(url.searchParams);
    for (const [key, value] of new URLSearchParams(url.hash.slice(1))) {
      params.set(key, value);
    }

    const type = params.get('type') ?? undefined;
    if (type && type !== 'recovery') return null;

    const accessToken = params.get('access_token') ?? undefined;
    const refreshToken = params.get('refresh_token') ?? undefined;
    if (type === 'recovery' && accessToken && refreshToken) {
      return { accessToken, refreshToken, type };
    }

    const code = params.get('code') ?? undefined;
    return code ? { code, type } : null;
  } catch {
    return null;
  }
}
