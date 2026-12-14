import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import { OWNER_ROLES, type OwnerAuthRequest } from '@/lib/server/identity';
import {
  isNeonAuthConfigured,
  neonAuthMethod,
  resolveNeonAuthSettings,
} from '@/lib/server/identity/host/neon-auth';

const AUTH_BASE_URL =
  'https://ep-raspy-heart-bicqx1gf.neonauth.c-5.ap-southeast-1.aws.neon.tech/neondb/auth';
const AUTH_JWKS_URL = `${AUTH_BASE_URL}/.well-known/jwks.json`;

function mockRequest(
  options: { headers?: Record<string, string>; cookies?: Record<string, string> } = {},
): OwnerAuthRequest {
  const headers = new Headers(options.headers);
  if (options.cookies && !headers.has('cookie')) {
    headers.set(
      'cookie',
      Object.entries(options.cookies)
        .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
        .join('; '),
    );
  }
  return { headers };
}

describe('Neon Auth owner identity adapter', () => {
  it('detects configuration and derives JWKS URL from NEON_AUTH_BASE_URL when omitted', () => {
    expect(isNeonAuthConfigured({ NODE_ENV: 'test' } as NodeJS.ProcessEnv)).toBe(false);
    expect(
      resolveNeonAuthSettings({
        NODE_ENV: 'test',
        NEON_AUTH_BASE_URL: `${AUTH_BASE_URL}/`,
      } as NodeJS.ProcessEnv),
    ).toEqual({
      baseUrl: AUTH_BASE_URL,
      jwksUrl: AUTH_JWKS_URL,
      issuers: [AUTH_BASE_URL, 'https://ep-raspy-heart-bicqx1gf.neonauth.c-5.ap-southeast-1.aws.neon.tech'],
    });
    expect(() =>
      resolveNeonAuthSettings({
        NODE_ENV: 'test',
        NEON_AUTH_BASE_URL: 'not-a-valid-url',
      } as NodeJS.ProcessEnv),
    ).toThrow(/NEON_AUTH_BASE_URL/);
  });

  it('authenticates signed Bearer JWT and 3-part session cookie against Neon Auth JWKS', async () => {
    const { publicKey, privateKey } = await generateKeyPair('EdDSA');
    const jwk = await exportJWK(publicKey);
    jwk.kid = 'neon-key-1';
    jwk.alg = 'EdDSA';
    const localJwks = createLocalJWKSet({ keys: [jwk] });

    const env = {
      NODE_ENV: 'test',
      NEON_AUTH_BASE_URL: AUTH_BASE_URL,
      NEON_AUTH_JWKS_URL: AUTH_JWKS_URL,
    } as NodeJS.ProcessEnv;

    const method = neonAuthMethod({ getKey: localJwks, env });

    const token = await new SignJWT({
      email: 'student@cognify.example',
      name: 'NISS Student',
      roles: ['admin', 'ignored-role'],
    })
      .setProtectedHeader({ alg: 'EdDSA', kid: 'neon-key-1' })
      .setSubject('550e8400-e29b-41d4-a716-446655440000')
      .setIssuer(AUTH_BASE_URL)
      .setExpirationTime('15m')
      .sign(privateKey);

    const headerRes = await method.authenticate(
      mockRequest({ headers: { Authorization: `Bearer ${token}` } }),
    );
    expect(headerRes).toMatchObject({
      status: 'authenticated',
      principal: {
        ownerId: '550e8400-e29b-41d4-a716-446655440000',
        kind: 'user',
        assurance: 'verified',
        channel: 'neon-auth',
      },
    });
    if (headerRes.status === 'authenticated') {
      expect(headerRes.principal.roles.has(OWNER_ROLES.admin)).toBe(true);
      expect(headerRes.principal.roles.has(OWNER_ROLES.coursePublish)).toBe(true);
      expect(headerRes.principal.roles.size).toBe(2);
    }

    expect(method.describeStoredOwner?.('550e8400-e29b-41d4-a716-446655440000')?.kind).toBe('user');
    expect(method.describeStoredOwner?.('local')).toBeUndefined();

    const cookieRes = await method.authenticate(
      mockRequest({ cookies: { '__Secure-neon-auth.session_token': token } }),
    );
    expect(cookieRes.status).toBe('authenticated');

    const opaqueCookieRes = await method.authenticate(
      mockRequest({ cookies: { 'better-auth.session_token': 'opaque-token.hmac' } }),
    );
    expect(opaqueCookieRes).toEqual({ status: 'not-applicable' });

    const invalidBearer = await method.authenticate(
      mockRequest({ headers: { authorization: 'Bearer invalid.jwt.payload' } }),
    );
    expect(invalidBearer.status).toBe('invalid');

    const wrongIssuerToken = await new SignJWT({})
      .setProtectedHeader({ alg: 'EdDSA', kid: 'neon-key-1' })
      .setSubject('user-2')
      .setIssuer('https://evil.example')
      .setExpirationTime('15m')
      .sign(privateKey);
    const wrongIssuerRes = await method.authenticate(
      mockRequest({ headers: { authorization: `Bearer ${wrongIssuerToken}` } }),
    );
    expect(wrongIssuerRes.status).toBe('invalid');
  });

  it('normalizes unsafe sub values with anon: prefix cleanly into storable owner ids', async () => {
    const { publicKey, privateKey } = await generateKeyPair('EdDSA');
    const jwk = await exportJWK(publicKey);
    jwk.kid = 'k2';
    const method = neonAuthMethod({
      getKey: createLocalJWKSet({ keys: [jwk] }),
      env: { NODE_ENV: 'test', NEON_AUTH_BASE_URL: AUTH_BASE_URL } as NodeJS.ProcessEnv,
    });
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: 'EdDSA', kid: 'k2' })
      .setSubject('anon:spoofed|special:chars')
      .setIssuer(AUTH_BASE_URL)
      .setExpirationTime('10m')
      .sign(privateKey);

    const res = await method.authenticate(mockRequest({ headers: { authorization: `Bearer ${token}` } }));
    expect(res.status).toBe('authenticated');
    if (res.status === 'authenticated') {
      expect(res.principal.ownerId).toMatch(/^neon_[A-Za-z0-9_-]+$/);
      expect(res.principal.kind).toBe('user');
      expect(method.describeStoredOwner?.(res.principal.ownerId)?.kind).toBe('user');
    }
  });
});
