import { createHash } from 'node:crypto';
import { createRemoteJWKSet, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from 'jose';
import {
  isStorableOwnerId,
  OWNER_ROLES,
  type OwnerAuthMethod,
  type OwnerAuthMethodResult,
  type OwnerAuthRequest,
  type StoredOwnerDescription,
} from '@/lib/server/identity';

const SESSION_COOKIE_NAMES = [
  '__Secure-neon-auth.session_token',
  'neon-auth.session_token',
  '__Secure-better-auth.session_token',
  'better-auth.session_token',
] as const;

export interface NeonAuthSettings {
  readonly baseUrl?: string;
  readonly jwksUrl: string;
  readonly issuers?: readonly string[];
}

export interface NeonAuthMethodOptions {
  /** Override JWKS URL resolver / key getter (used in deterministic unit tests). */
  getKey?: JWTVerifyGetKey;
  /** Override environment lookup. */
  env?: NodeJS.ProcessEnv;
}

/** Whether Neon Auth is configured in the environment. */
export function isNeonAuthConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.NEON_AUTH_JWKS_URL?.trim() || env.NEON_AUTH_BASE_URL?.trim());
}

/** Parse and validate Neon Auth settings from environment variables. */
export function resolveNeonAuthSettings(
  env: NodeJS.ProcessEnv = process.env,
): NeonAuthSettings | undefined {
  const rawBase = env.NEON_AUTH_BASE_URL?.trim();
  const rawJwks = env.NEON_AUTH_JWKS_URL?.trim();
  if (!rawBase && !rawJwks) return undefined;

  let normalizedBase: string | undefined;
  let origin: string | undefined;
  if (rawBase) {
    let parsedBase: URL;
    try {
      parsedBase = new URL(rawBase);
    } catch {
      throw new Error(`NEON_AUTH_BASE_URL must be a valid URL, got ${JSON.stringify(rawBase)}.`);
    }
    normalizedBase = parsedBase.toString().replace(/\/$/, '');
    origin = parsedBase.origin;
  }

  const jwksCandidate = rawJwks || `${normalizedBase}/.well-known/jwks.json`;
  let parsedJwks: URL;
  try {
    parsedJwks = new URL(jwksCandidate);
  } catch {
    throw new Error(`NEON_AUTH_JWKS_URL must be a valid URL, got ${JSON.stringify(jwksCandidate)}.`);
  }

  const explicitIssuer = env.NEON_AUTH_ISSUER?.trim();
  const issuers = explicitIssuer
    ? [explicitIssuer]
    : normalizedBase && origin
      ? normalizedBase === origin
        ? [origin]
        : [normalizedBase, origin]
      : undefined;

  return {
    baseUrl: normalizedBase,
    jwksUrl: parsedJwks.toString(),
    issuers,
  };
}

function isThreePartJwt(token: string): boolean {
  const parts = token.split('.');
  return parts.length === 3 && parts.every((part) => part.length > 0);
}

function readCookieMap(cookieHeader: string | null): Map<string, string> {
  const map = new Map<string, string>();
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const name = part.slice(0, eq).trim();
    const rawValue = part.slice(eq + 1).trim();
    if (!name || map.has(name)) continue;
    try {
      map.set(name, decodeURIComponent(rawValue));
    } catch {
      map.set(name, rawValue);
    }
  }
  return map;
}

function extractToken(req: OwnerAuthRequest): { token?: string; invalidReason?: string } {
  const authHeader = req.headers.get('authorization');
  if (authHeader !== null) {
    const trimmed = authHeader.trim();
    const match = /^Bearer\s+(.+)$/i.exec(trimmed);
    if (match) {
      const candidate = match[1]!.trim();
      if (!isThreePartJwt(candidate)) {
        return { invalidReason: 'Malformed Neon Auth bearer token.' };
      }
      return { token: candidate };
    }
    if (/^Bearer\b/i.test(trimmed)) {
      return { invalidReason: 'Missing Neon Auth bearer token.' };
    }
  }

  const cookies = readCookieMap(req.headers.get('cookie'));
  for (const name of SESSION_COOKIE_NAMES) {
    const rawCookie = cookies.get(name)?.trim();
    if (!rawCookie) continue;
    // Better Auth may issue an opaque signed cookie (`token.hmac`) alongside JWTs;
    // only attempt JWKS JWT verification when the cookie holds a 3-part JWS.
    if (isThreePartJwt(rawCookie)) {
      return { token: rawCookie };
    }
  }

  return {};
}

function toStorableOwnerId(subjectId: string): string {
  if (isStorableOwnerId(subjectId) && !subjectId.startsWith('anon:') && !subjectId.startsWith('neon_')) {
    return subjectId;
  }
  const digest = createHash('sha256').update(subjectId).digest('base64url');
  return `neon_${digest}`;
}

function extractRoles(payload: JWTPayload): ReadonlySet<string> {
  const known = new Set<string>(Object.values(OWNER_ROLES));
  const roles = new Set<string>([OWNER_ROLES.coursePublish]);
  const rawList = Array.isArray(payload.roles)
    ? payload.roles
    : typeof payload.role === 'string'
      ? [payload.role]
      : [];
  for (const entry of rawList) {
    if (typeof entry === 'string' && known.has(entry)) {
      roles.add(entry);
    }
  }
  return roles;
}

/**
 * Owner authentication method backed by Neon Auth (Managed Better Auth) JWKS.
 * Verifies Bearer JWTs (or 3-part JWT session cookies) using only the public
 * `@/lib/server/identity` contract.
 */
export function neonAuthMethod(options: NeonAuthMethodOptions = {}): OwnerAuthMethod {
  let cachedJwksUrl: string | undefined;
  let cachedKeySet: JWTVerifyGetKey | undefined;

  const getKeyResolver = (jwksUrl: string): JWTVerifyGetKey => {
    if (options.getKey) return options.getKey;
    if (!cachedKeySet || cachedJwksUrl !== jwksUrl) {
      cachedJwksUrl = jwksUrl;
      cachedKeySet = createRemoteJWKSet(new URL(jwksUrl));
    }
    return cachedKeySet;
  };

  return {
    name: 'neon-auth',
    async authenticate(req: OwnerAuthRequest): Promise<OwnerAuthMethodResult> {
      const settings = resolveNeonAuthSettings(options.env ?? process.env);
      if (!settings) return { status: 'not-applicable' };

      const extracted = extractToken(req);
      if (extracted.invalidReason) {
        return { status: 'invalid', reason: extracted.invalidReason };
      }
      if (!extracted.token) {
        return { status: 'not-applicable' };
      }

      try {
        const { payload } = await jwtVerify(extracted.token, getKeyResolver(settings.jwksUrl), {
          ...(settings.issuers && settings.issuers.length > 0
            ? { issuer: [...settings.issuers] }
            : {}),
        });
        const subjectId = typeof payload.sub === 'string' ? payload.sub.trim() : '';
        if (!subjectId) {
          return { status: 'invalid', reason: 'Neon Auth token is missing a subject (sub).' };
        }
        return {
          status: 'authenticated',
          principal: {
            ownerId: toStorableOwnerId(subjectId),
            kind: 'user',
            roles: extractRoles(payload),
            assurance: 'verified',
            channel: 'neon-auth',
          },
        };
      } catch {
        return { status: 'invalid', reason: 'Invalid or expired Neon Auth token.' };
      }
    },
    describeStoredOwner(ownerId: string): StoredOwnerDescription | undefined {
      const isUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ownerId);
      if (!ownerId.startsWith('neon_') && !isUuid) {
        return undefined;
      }
      return {
        kind: 'user',
        roles: new Set([OWNER_ROLES.coursePublish]),
      };
    },
  };
}
