import 'server-only';
import { Pool } from 'pg';

export type JudgeAccess = { email: string; salt: string; verifier: string };

// A missing private record must never unlock the demo. Keep this independent
// of the classroom store bootstrap so auth lookup cannot trigger migrations.
let pool: Pool | undefined;
export async function loadJudgeAccess(): Promise<JudgeAccess | null> {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString || process.env.NEXT_PHASE === 'phase-production-build') return null;
  if (!pool) {
    pool = new Pool({
      connectionString,
      max: 2,
      connectionTimeoutMillis: 4000,
      query_timeout: 4000,
      idleTimeoutMillis: 15000,
      allowExitOnIdle: true,
    });
    pool.on('error', () => console.warn('Judge access connection unavailable'));
  }
  try {
    const { rows } = await pool.query<JudgeAccess>(
      'SELECT email, salt, verifier FROM cognify_studio.judge_access WHERE singleton = TRUE',
    );
    return rows[0] ?? null;
  } catch (error) {
    // Deployments without this optional table still support normal sign-in.
    if ((error as { code?: string }).code !== '42P01') {
      console.warn('Judge access unavailable');
    }
    return null;
  }
}
