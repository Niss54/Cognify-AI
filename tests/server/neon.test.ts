import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  deriveUnpooledNeonUrl,
  getNeonConfig,
  isNeonPoolerUrl,
  resolveDirectDatabaseUrl,
} from '@/lib/server/neon';

const POOLED_NEON =
  'postgresql://neondb_owner:secret@ep-raspy-heart-bicqx1gf-pooler.c-5.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require';
const DIRECT_NEON =
  'postgresql://neondb_owner:secret@ep-raspy-heart-bicqx1gf.c-5.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require';

describe('Neon URL helpers and configuration', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('detects Neon PgBouncer pooler URLs accurately', () => {
    expect(isNeonPoolerUrl(POOLED_NEON)).toBe(true);
    expect(isNeonPoolerUrl(DIRECT_NEON)).toBe(false);
    expect(isNeonPoolerUrl('postgres://postgres:pw@127.0.0.1:5432/cognify_ai')).toBe(false);
    expect(isNeonPoolerUrl('postgres://user:pw@my-pooler.example.com:5432/db')).toBe(false);
    expect(isNeonPoolerUrl(undefined)).toBe(false);
    expect(isNeonPoolerUrl('not-a-url')).toBe(false);
  });

  it('strips -pooler from Neon URLs while leaving direct and non-Neon URLs untouched', () => {
    expect(deriveUnpooledNeonUrl(POOLED_NEON)).toBe(DIRECT_NEON);
    expect(deriveUnpooledNeonUrl(DIRECT_NEON)).toBe(DIRECT_NEON);
    const local = 'postgres://cognify_ai:dev@127.0.0.1:5432/cognify_ai';
    expect(deriveUnpooledNeonUrl(local)).toBe(local);
    expect(deriveUnpooledNeonUrl('bad url')).toBe('bad url');
  });

  it('prefers explicit DATABASE_URL_UNPOOLED for the active env URL, without overriding unrelated test URLs', () => {
    const customDirect = 'postgresql://neondb_owner:secret@ep-custom.ap-southeast-1.aws.neon.tech/neondb';
    const env = {
      NODE_ENV: 'test',
      DATABASE_URL: POOLED_NEON,
      DATABASE_URL_UNPOOLED: customDirect,
    } as NodeJS.ProcessEnv;

    expect(resolveDirectDatabaseUrl(POOLED_NEON, env)).toBe(customDirect);
    expect(resolveDirectDatabaseUrl(undefined, env)).toBe(customDirect);

    const testLocalUrl = 'postgres://test:test@127.0.0.1:5433/isolated_contract';
    expect(resolveDirectDatabaseUrl(testLocalUrl, env)).toBe(testLocalUrl);

    const derivedOnlyEnv = { NODE_ENV: 'test', DATABASE_URL: POOLED_NEON } as NodeJS.ProcessEnv;
    expect(resolveDirectDatabaseUrl(POOLED_NEON, derivedOnlyEnv)).toBe(DIRECT_NEON);
  });

  it('collects trimmed Neon stack metadata from environment variables', () => {
    const config = getNeonConfig({
      NODE_ENV: 'test',
      NEON_ORG_ID: ' org-billowing-dream-76506556 ',
      NEON_PROJECT_ID: 'silent-water-51594679',
      NEON_BRANCH_ID: 'br-solitary-night-bimya7t4',
      DATABASE_URL: POOLED_NEON,
      NEON_DATA_API_URL: 'https://ep-raspy-heart-bicqx1gf.apirest.c-5.ap-southeast-1.aws.neon.tech/neondb/rest/v1',
      NEON_AUTH_BASE_URL: 'https://ep-raspy-heart-bicqx1gf.neonauth.c-5.ap-southeast-1.aws.neon.tech/neondb/auth',
      NEON_AUTH_JWKS_URL:
        'https://ep-raspy-heart-bicqx1gf.neonauth.c-5.ap-southeast-1.aws.neon.tech/neondb/auth/.well-known/jwks.json',
      AWS_ENDPOINT_URL_S3: 'https://br-solitary-night-bimya7t4.storage.c-5.ap-southeast-1.aws.neon.tech',
      AWS_REGION: 'ap-southeast-1',
      ASSET_S3_BUCKET: 'assets',
    } as NodeJS.ProcessEnv);

    expect(config).toMatchObject({
      orgId: 'org-billowing-dream-76506556',
      projectId: 'silent-water-51594679',
      branchId: 'br-solitary-night-bimya7t4',
      pooledDatabaseUrl: POOLED_NEON,
      directDatabaseUrl: DIRECT_NEON,
      s3Bucket: 'assets',
      s3Region: 'ap-southeast-1',
    });
  });
});
