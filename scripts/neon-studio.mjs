import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { enableNeonDNS } from './neon-dns.mjs';
import pg from 'pg';
const vault = fileURLToPath(new URL('../.private/studio.dpapi', import.meta.url));
const env = { ...process.env };
if (process.platform === 'win32' && existsSync(vault) && !env.STUDIO_DATABASE_URL) {
  const child = spawnSync(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      "$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Security; [Console]::Out.Write([Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($env:STUDIO_VAULT),$null,'CurrentUser')))",
    ],
    {
      env: { ...process.env, STUDIO_VAULT: vault },
      windowsHide: true,
      encoding: 'utf8',
      timeout: 15000,
    },
  );
  if (child.status !== 0) throw Error('Local studio vault unavailable.');
  Object.assign(env, JSON.parse(child.stdout), process.env);
}
const url = env.STUDIO_DATABASE_URL;
if (!url || new URL(url).username !== 'cognify_studio') throw Error('Studio login missing');
enableNeonDNS({ ...env, DATABASE_URL: url });
if (process.argv.includes('--migrate')) {
  const client = new pg.Client({
    connectionString: url,
    enableChannelBinding: true,
    connectionTimeoutMillis: 20000,
  });
  let stage = 'connect';
  try {
    await client.connect();
    const {
      rows: [r],
    } = await client.query(
      "select current_schema() s,current_user u,current_setting('neon.project_id') p,current_setting('neon.branch_id') b",
    );
    if (
      r.s !== 'cognify_studio' ||
      r.u !== r.s ||
      r.p !== 'silent-water-51594679' ||
      r.b !== 'br-solitary-night-bimya7t4'
    )
      throw Error('Unexpected schema');
    const { applySchemaMigrations, verifySchemaMigrations } =
      await import('@cognify-ai/storage/pg-migrations');
    const mod = await import('../lib/persistence/schema-stores.ts');
    const sets = (mod.default || mod).APP_SCHEMA_STORES;
    for (const set of sets) {
      stage = set.store;
      console.log(stage, (await applySchemaMigrations(client, set)).length);
    }
    stage = 'checksums';
    await verifySchemaMigrations(client, sets);
    console.log(
      (
        await client.query(
          "select count(*) tables, count(*) filter (where has_table_privilege('anonymous',format('%I.%I',schemaname,tablename),'SELECT') OR has_table_privilege('authenticated',format('%I.%I',schemaname,tablename),'SELECT')) exposed from pg_tables where schemaname=current_schema()",
        )
      ).rows,
    );
  } catch (err) {
    console.log(
      'Migration error',
      stage,
      err.name,
      err.code,
      err.routine,
      err.message.replace(/[^a-zA-Z_ .]/g, ' ').slice(0, 140),
    );
    process.exitCode = 1;
  } finally {
    await client.end();
  }
} else {
  // Next inherits --import in each worker. Reuse the server environment so
  // workers never launch another PowerShell process to decrypt the vault.
  process.env.STUDIO_DATABASE_URL = url;
  process.env.DATABASE_URL = url;
  // Do not let Next load a different administrative role for advisory locks.
  const direct = new URL(url);
  direct.hostname = direct.hostname.replace(/-pooler(?=\.)/, '');
  process.env.DATABASE_URL_UNPOOLED = direct.toString();
  if (env.NEON_DNS_FALLBACK) process.env.NEON_DNS_FALLBACK = env.NEON_DNS_FALLBACK;
  for (const [source, target] of [
    ['GEMINI_API_KEY', 'STUDIO_GOOGLE'],
    ['ELEVENLABS_API_KEY', 'STUDIO_VOICE'],
    ['DEEPSEEK_API_KEY', 'STUDIO_DEEPSEEK'],
    ['TAVILY_API_KEY', 'STUDIO_SEARCH'],
  ]) {
    if (env[source] && !process.env[target]) process.env[target] = env[source];
  }
  for (const k of [
    'AWS_ENDPOINT_URL_S3',
    'AWS_REGION',
    'AWS_ACCESS_KEY_ID',
    'AWS_SECRET_ACCESS_KEY',
  ])
    if (env[k]) process.env[k] = env[k];
  process.env.ASSET_S3_BUCKET = 'assets';
  process.env.AWS_S3_FORCE_PATH_STYLE = 'true';
}
