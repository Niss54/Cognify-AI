import 'dotenv/config';
import dotenv from 'dotenv';
import { existsSync } from 'node:fs';
import { Client } from 'pg';
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

if (existsSync('.env.local')) {
  dotenv.config({ path: '.env.local', override: true });
}

function redactHost(rawUrl) {
  try {
    return new URL(rawUrl).host;
  } catch {
    return '(invalid URL)';
  }
}

function resolveDirectUrl(databaseUrl, explicitDirect) {
  if (explicitDirect?.trim()) return explicitDirect.trim();
  const parsed = new URL(databaseUrl);
  const labels = parsed.hostname.split('.');
  if (labels[0]?.endsWith('-pooler')) {
    labels[0] = labels[0].slice(0, -'-pooler'.length);
    parsed.hostname = labels.join('.');
  }
  return parsed.toString();
}

async function checkPostgres(label, connectionString, bootstrapSchema = false) {
  const client = new Client({
    connectionString,
    connectionTimeoutMillis: 15_000,
  });
  try {
    await client.connect();
    const {
      rows: [row],
    } = await client.query('SELECT current_database() AS db, current_user AS usr, version() AS ver');
    console.log(`[pg:${label}] OK host=${redactHost(connectionString)} db=${row.db} user=${row.usr}`);

    if (bootstrapSchema) {
      const { applySchemaMigrations, verifySchemaMigrations } = await import(
        '@cognify-ai/storage/pg-migrations'
      );
      const { APP_SCHEMA_STORES } = await import('../lib/persistence/schema-stores.ts');
      for (const set of APP_SCHEMA_STORES) {
        const applied = await applySchemaMigrations(client, set);
        console.log(`[pg:migrate] ${set.store}: ${applied.length} migration(s) applied`);
      }
      await verifySchemaMigrations(client, APP_SCHEMA_STORES);
      console.log('[pg:migrate] All APP_SCHEMA_STORES checksums verified.');
    }
    return true;
  } catch (err) {
    console.error(
      `[pg:${label}] FAILED host=${redactHost(connectionString)}: ${err instanceof Error ? err.message : String(err)}`,
    );
    return false;
  } finally {
    await client.end().catch(() => {});
  }
}

async function checkStorage() {
  const bucket = process.env.ASSET_S3_BUCKET?.trim() || 'assets';
  if (!process.env.AWS_ENDPOINT_URL_S3 || !process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
    console.log('[s3] SKIPPED (AWS_ENDPOINT_URL_S3 / AWS credentials not set)');
    return true;
  }
  const s3 = new S3Client({
    forcePathStyle: process.env.AWS_S3_FORCE_PATH_STYLE === '1' || process.env.AWS_S3_FORCE_PATH_STYLE === 'true',
  });
  const key = 'healthchecks/neon-bootstrap-probe.txt';
  try {
    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: 'Cognify AI Neon Object Storage check',
        ContentType: 'text/plain',
      }),
    );
    const getRes = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    const text = await getRes.Body?.transformToString();
    const signedUrl = await getSignedUrl(s3, new GetObjectCommand({ Bucket: bucket, Key: key }), {
      expiresIn: 300,
    });
    await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key })).catch(() => {});
    console.log(
      `[s3] OK bucket=${bucket} host=${redactHost(process.env.AWS_ENDPOINT_URL_S3)} roundtrip=${text?.length ?? 0}B presignedHost=${redactHost(signedUrl)}`,
    );
    return true;
  } catch (err) {
    console.error(
      `[s3] FAILED bucket=${bucket} host=${redactHost(process.env.AWS_ENDPOINT_URL_S3)}: ${err instanceof Error ? err.message : String(err)}`,
    );
    return false;
  }
}

async function checkHttpEndpoint(label, rawUrl) {
  if (!rawUrl?.trim()) {
    console.log(`[${label}] SKIPPED (unset)`);
    return true;
  }
  try {
    const res = await fetch(rawUrl.trim(), {
      method: 'GET',
      signal: AbortSignal.timeout(10_000),
    });
    console.log(`[${label}] HTTP ${res.status} host=${redactHost(rawUrl)}`);
    return res.status < 500;
  } catch (err) {
    console.error(
      `[${label}] FAILED host=${redactHost(rawUrl)}: ${err instanceof Error ? err.message : String(err)}`,
    );
    return false;
  }
}

const databaseUrl = process.env.DATABASE_URL?.trim();
if (!databaseUrl) {
  console.error('DATABASE_URL is required (check .env or .env.local).');
  process.exit(1);
}

const directUrl = resolveDirectUrl(databaseUrl, process.env.DATABASE_URL_UNPOOLED);
const skipMigrate = process.argv.includes('--check-only');

const results = [
  await checkPostgres('pooled', databaseUrl, false),
  await checkPostgres('direct', directUrl, !skipMigrate),
  await checkStorage(),
  await checkHttpEndpoint('auth:jwks', process.env.NEON_AUTH_JWKS_URL),
  await checkHttpEndpoint('data-api', process.env.NEON_DATA_API_URL),
];

if (results.some((ok) => !ok)) {
  process.exitCode = 1;
}
