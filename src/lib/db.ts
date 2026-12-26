import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL;

declare global {
  // eslint-disable-next-line no-var
  var __sanmartPool: Pool | undefined;
}

export function getPool(): Pool {
  if (!connectionString) {
    throw new Error('DATABASE_URL belum dikonfigurasi pada environment variables.');
  }
  if (!global.__sanmartPool) {
    const isLocal = connectionString.includes('localhost') || connectionString.includes('127.0.0.1');
    global.__sanmartPool = new Pool({
      connectionString,
      ssl: isLocal ? undefined : { rejectUnauthorized: false },
      max: 10,
      idleTimeoutMillis: 30000,
    });
  }
  return global.__sanmartPool;
}

export async function query<T = Record<string, unknown>>(
  text: string,
  params?: unknown[]
): Promise<{ rows: T[]; rowCount: number | null }> {
  const pool = getPool();
  return pool.query(text, params) as unknown as Promise<{ rows: T[]; rowCount: number | null }>;
}
