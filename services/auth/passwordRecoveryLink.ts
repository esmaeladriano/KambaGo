export type PasswordRecoveryLink = {
  accessToken?: string;
  refreshToken?: string;
  code?: string;
  type?: string;
  demoEmail?: string;
};

function isSupportedResetProtocol(url: URL): boolean {
  if (url.protocol === 'kambago:') {
    return (
      (url.hostname === 'reset-password' && ['', '/'].includes(url.pathname)) ||
      (url.hostname === '' && url.pathname === '/reset-password')
    );
  }

  if (url.protocol === 'http:' || url.protocol === 'https:') {
    const cleanPath = url.pathname.replace(/\/+$/, '');
    return cleanPath === '/reset-password' || cleanPath === '/(auth)/reset-password';
  }

  return false;
}

export function parsePasswordRecoveryLink(rawUrl: string): PasswordRecoveryLink | null {
  try {
    const url = new URL(rawUrl);
    if (!isSupportedResetProtocol(url)) return null;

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

    const demoEmail = params.get('email') ?? undefined;
    const code = params.get('code') ?? undefined;
    return code ? { code, type, ...(demoEmail ? { demoEmail } : {}) } : null;
  } catch {
    return null;
  }
}
