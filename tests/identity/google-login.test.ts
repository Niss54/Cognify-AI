import { describe, it, expect, vi } from 'vitest';
import { generateKeyPair, SignJWT } from 'jose';
import { beginGoogle, finishGoogle, googleConfig, googleAuthMethod, readGoogleSession } from '@/lib/server/identity/host/google';

const env = {
  NODE_ENV: 'test', GOOGLE_CLIENT_ID: 'test.apps.googleusercontent.com',
  GOOGLE_CLIENT_SECRET: 'test', GOOGLE_SESSION_SECRET: 'x'.repeat(45),
  COGNIFY_PUBLIC_URL: 'https://example.org',
} as const;
const config = googleConfig(env)!;
describe('Google sign-in', () => {
  it('rejects unsafe deployments and disables login without credentials', () => {
    expect(googleConfig({ NODE_ENV: 'test' })).toBeNull();
    for (const overrides of [{ OWNER_SINGLE_USER: 'true' }, { PERSISTENCE_SHARED_OWNER_ID: 'abc' },
      { COGNIFY_PUBLIC_URL: 'http://example.org' }, { GOOGLE_SESSION_SECRET: '' }]) {
      expect(() => googleConfig({ ...env, ...overrides })).toThrow();
    }
  });
  it('checks state before any outbound request and rejects invalid session cookies', async () => {
    const flow = await beginGoogle(config);
    const send = vi.fn();
    expect(flow.url.searchParams.get('redirect_uri')).toBe('https://example.org/api/auth/google/callback');
    expect(flow.url.searchParams.get('code_challenge_method')).toBe('S256');
    await expect(finishGoogle(config, new URLSearchParams('state=a&code=b'), flow.token, undefined, send)).rejects.toThrow();
    expect(send).not.toHaveBeenCalled();
    expect(await readGoogleSession(config, flow.token)).toBeNull();
  });
  it('verifies signed ID tokens and keeps different students separate', async () => {
    const { privateKey, publicKey } = await generateKeyPair('RS256');
    const flow = await beginGoogle(config);
    const query = flow.url.searchParams;
    const params = new URLSearchParams({ code: 'fake', state: query.get('state')! });
    async function login(subject: string, nonce = query.get('nonce'), verified = true) {
      const id_token = await new SignJWT({ nonce, email: 'test@example.org', email_verified: verified })
        .setProtectedHeader({ alg: 'RS256' }).setIssuer('https://accounts.google.com')
        .setSubject(subject).setAudience(config.clientId).setIssuedAt().setExpirationTime('2m').sign(privateKey);
      return finishGoogle(config, params, flow.token, async () => publicKey, async () => Response.json({ id_token }));
    }
    await expect(login('abc', 'incorrect')).rejects.toThrow();
    await expect(login('abc', undefined, false)).rejects.toThrow();
    const first = await login('abc');
    const user = await readGoogleSession(config, first);
    expect(user?.ownerId).toMatch(/^google_/);
    expect(await readGoogleSession(config, await login('abc'))).toEqual(user);
    expect(await readGoogleSession(config, await login('xyz'))).not.toEqual(user);
    const method = googleAuthMethod(config);
    const authenticate = (value: string) => method.authenticate({ headers: new Headers({ cookie: config.cookie + '=' + value }) });
    expect(await authenticate(first)).toMatchObject({ status: 'authenticated', principal: { ownerId: user!.ownerId } });
    expect(await authenticate(first + 'x')).toMatchObject({ status: 'invalid' });
  });
});
