import 'server-only';

/**
 * Sanitize an internal post-auth / UI redirect path against open redirects.
 * Only allows single-slash relative paths (never protocol-relative `//`,
 * backslashes, control chars, or external schemes).
 */
export function sanitizeRelativeRedirect(
  raw: string | null | undefined,
  fallback = '/',
): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/')) return fallback;
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return fallback;
  if (/[\r\n\0\\]/.test(trimmed)) return fallback;
  try {
    const base = new URL('https://cognifier.invalid');
    const resolved = new URL(trimmed, base);
    if (resolved.origin !== base.origin) return fallback;
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return fallback;
  }
}
