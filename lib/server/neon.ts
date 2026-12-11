import 'server-only';

const NEON_HOST_SUFFIX = '.neon.tech';
const NEON_POOLER_SUFFIX = '-pooler';

export interface NeonConfig {
  readonly orgId?: string;
  readonly projectId?: string;
  readonly branchId?: string;
  readonly pooledDatabaseUrl?: string;
  readonly directDatabaseUrl?: string;
  readonly dataApiUrl?: string;
  readonly authBaseUrl?: string;
  readonly authJwksUrl?: string;
  readonly s3EndpointUrl?: string;
  readonly s3Region?: string;
  readonly s3Bucket?: string;
}

/** True when a PostgreSQL connection URL targets a Neon PgBouncer (`-pooler`) host. */
export function isNeonPoolerUrl(connectionString: string | undefined): boolean {
  if (!connectionString) return false;
  try {
    const { hostname } = new URL(connectionString);
    if (!hostname.endsWith(NEON_HOST_SUFFIX)) return false;
    const firstLabel = hostname.split('.')[0] ?? '';
    return firstLabel.endsWith(NEON_POOLER_SUFFIX);
  } catch {
    return false;
  }
}

/**
 * Derive Neon's direct (unpooled) connection string from a pooled `-pooler`
 * URL by stripping the `-pooler` endpoint suffix, or return the input unchanged
 * when it is already direct, non-Neon, or unparseable.
 */
export function deriveUnpooledNeonUrl(connectionString: string): string {
  try {
    const parsed = new URL(connectionString);
    if (!parsed.hostname.endsWith(NEON_HOST_SUFFIX)) return connectionString;
    const labels = parsed.hostname.split('.');
    if (labels[0] && labels[0].endsWith(NEON_POOLER_SUFFIX)) {
      labels[0] = labels[0].slice(0, -NEON_POOLER_SUFFIX.length);
      parsed.hostname = labels.join('.');
      return parsed.toString();
    }
    return connectionString;
  } catch {
    return connectionString;
  }
}

/**
 * Resolve the direct (non-pooled) PostgreSQL URL required for session-scoped
 * operations (`LISTEN`/`NOTIFY`, session `pg_try_advisory_lock`, schema bootstrap).
 * Uses `DATABASE_URL_UNPOOLED` / `DIRECT_URL` when resolving the configured
 * environment URL, otherwise strips Neon's `-pooler` suffix when present.
 */
export function resolveDirectDatabaseUrl(
  pooledOrDefaultUrl: string | undefined,
  env: NodeJS.ProcessEnv = process.env,
): string | undefined {
  const explicitDirect = env.DATABASE_URL_UNPOOLED?.trim() || env.DIRECT_URL?.trim();
  const base = pooledOrDefaultUrl?.trim() || env.DATABASE_URL?.trim();
  if (explicitDirect && (!base || base === env.DATABASE_URL?.trim())) {
    return explicitDirect;
  }
  if (!base) return undefined;
  return deriveUnpooledNeonUrl(base);
}

/** Read Neon environment metadata for observability, Storage, Auth, and DB routing. */
export function getNeonConfig(env: NodeJS.ProcessEnv = process.env): NeonConfig {
  const pooledDatabaseUrl = env.DATABASE_URL?.trim() || undefined;
  return {
    orgId: env.NEON_ORG_ID?.trim() || undefined,
    projectId: env.NEON_PROJECT_ID?.trim() || undefined,
    branchId: env.NEON_BRANCH_ID?.trim() || undefined,
    pooledDatabaseUrl,
    directDatabaseUrl: resolveDirectDatabaseUrl(pooledDatabaseUrl, env),
    dataApiUrl: env.NEON_DATA_API_URL?.trim() || undefined,
    authBaseUrl: env.NEON_AUTH_BASE_URL?.trim() || undefined,
    authJwksUrl: env.NEON_AUTH_JWKS_URL?.trim() || undefined,
    s3EndpointUrl: env.AWS_ENDPOINT_URL_S3?.trim() || undefined,
    s3Region: env.AWS_REGION?.trim() || undefined,
    s3Bucket: env.ASSET_S3_BUCKET?.trim() || undefined,
  };
}
