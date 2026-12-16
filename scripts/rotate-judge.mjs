// Windows operator utility. Use the existing Studio vault, never a public URL or a CLI password.
// node --import ./scripts/neon-studio.mjs scripts/rotate-judge.mjs --apply
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const schema = `
  CREATE TABLE IF NOT EXISTS cognify_studio.judge_access (
    singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
    email text NOT NULL,
    salt text NOT NULL CHECK (length(salt) = 32),
    verifier text NOT NULL CHECK (length(verifier) = 64),
    rotated_at timestamptz NOT NULL DEFAULT now()
  );
  REVOKE ALL ON TABLE cognify_studio.judge_access FROM PUBLIC, anonymous, authenticated;
  ALTER TABLE cognify_studio.judge_access ENABLE ROW LEVEL SECURITY;
`;

function protect(plaintext) {
  const child = spawnSync(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      `$ErrorActionPreference='Stop'
     Add-Type -AssemblyName System.Security
     $inputBytes=[Text.Encoding]::UTF8.GetBytes([Console]::In.ReadToEnd())
     $cipher=[Security.Cryptography.ProtectedData]::Protect($inputBytes,$null,'CurrentUser')
     $check=[Security.Cryptography.ProtectedData]::Unprotect($cipher,$null,'CurrentUser')
     if([Convert]::ToBase64String($check) -cne [Convert]::ToBase64String($inputBytes)){exit 1}
     [Console]::Out.Write([Convert]::ToBase64String($cipher))`,
    ],
    { input: plaintext, encoding: 'utf8', windowsHide: true, timeout: 15000 },
  );
  if (child.status !== 0 || !child.stdout) throw Error('Windows encryption unavailable');
  return Buffer.from(child.stdout, 'base64');
}

async function rotate(db, local) {
  const email = 'review-' + randomBytes(12).toString('hex') + '@cognifier.in';
  const password = randomBytes(32).toString('base64url');
  const salt = randomBytes(16);
  const digest = scryptSync(password, salt, 32);
  const encrypted = local ? null : protect(JSON.stringify({ email, password }));
  await db.query('BEGIN');
  try {
    if (!local) {
      const {
        rows: [r],
      } = await db.query(`SELECT current_schema() s, current_user u,
        current_setting('neon.project_id') p, current_setting('neon.branch_id') b`);
      if (
        r.p !== 'silent-water-51594679' ||
        r.b !== 'br-solitary-night-bimya7t4' ||
        r.s !== 'cognify_studio' ||
        r.u !== r.s
      )
        throw Error('Wrong Studio database');
    }
    await db.exec(schema);
    await db.query(
      `INSERT INTO cognify_studio.judge_access (email, salt, verifier)
      VALUES ($1, $2, $3) ON CONFLICT (singleton) DO UPDATE SET email=excluded.email,
      salt=excluded.salt, verifier=excluded.verifier, rotated_at=now()`,
      [email, salt.toString('hex'), digest.toString('hex')],
    );
    const { rows } = await db.query(`SELECT email, salt, verifier,
      has_table_privilege('anonymous', 'cognify_studio.judge_access', 'SELECT, INSERT, UPDATE, DELETE')
      OR has_table_privilege('authenticated', 'cognify_studio.judge_access', 'SELECT, INSERT, UPDATE, DELETE')
      AS exposed FROM cognify_studio.judge_access`);
    if (
      rows.length !== 1 ||
      rows[0].exposed ||
      rows[0].email !== email ||
      !timingSafeEqual(
        scryptSync(password, Buffer.from(rows[0].salt, 'hex'), 32),
        Buffer.from(rows[0].verifier, 'hex'),
      )
    )
      throw Error('Private verification failed');
    if (encrypted) {
      const dir = new URL('../.private/', import.meta.url);
      mkdirSync(dir, { recursive: true });
      const file = 'judge-' + Date.now() + '.dpapi';
      writeFileSync(fileURLToPath(new URL(file, dir)), encrypted, { flag: 'wx', mode: 0o600 });
      console.log('Encrypted copy saved in .private/' + file);
    }
    await db.query('COMMIT');
    console.log('Verified one private judge record, no app role permissions');
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  }
}

async function main() {
  if (process.argv.includes('--test')) {
    const { PGlite } = await import('@electric-sql/pglite');
    const db = new PGlite();
    try {
      await db.exec(
        'CREATE SCHEMA cognify_studio; CREATE ROLE anonymous; CREATE ROLE authenticated;',
      );
      await rotate(db, true);
      await rotate(db, true);
    } finally {
      await db.close();
    }
    return;
  }
  if (
    process.platform !== 'win32' ||
    !process.argv.includes('--apply') ||
    !process.env.STUDIO_DATABASE_URL
  ) {
    throw Error('Requires the local Windows Studio vault and --apply');
  }
  const db = new pg.Client({
    connectionString: process.env.STUDIO_DATABASE_URL,
    connectionTimeoutMillis: 15000,
    enableChannelBinding: true,
  });
  await db.connect();
  try {
    await rotate({ query: db.query.bind(db), exec: db.query.bind(db) }, false);
  } finally {
    await db.end();
  }
}
main().catch((error) => {
  console.error('Judge rotation failed', error.code || error.name);
  process.exitCode = 1;
});
