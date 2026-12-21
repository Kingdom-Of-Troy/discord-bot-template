import postgres from 'postgres';
import { env } from '@/env';

let sql: postgres.Sql | null = null;
let ready: Promise<void> | null = null;

const migrate = async (db: postgres.Sql): Promise<void> => {
  await db`
    CREATE TABLE IF NOT EXISTS warnings (
      id SERIAL PRIMARY KEY,
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      moderator_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  // One row per ban. The row ID is the case ID shown to the member and in logs.
  await db`
    CREATE TABLE IF NOT EXISTS ban_cases (
      id SERIAL PRIMARY KEY,
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      user_tag TEXT NOT NULL,
      moderator_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      banned_at TIMESTAMPTZ NOT NULL,
      expires_at TIMESTAMPTZ,
      dm_status TEXT NOT NULL DEFAULT 'pending',
      dm_error TEXT,
      active BOOLEAN NOT NULL DEFAULT true
    )
  `;
  await db`
    CREATE INDEX IF NOT EXISTS ban_cases_expiry
    ON ban_cases (expires_at) WHERE active AND expires_at IS NOT NULL
  `;
};

/** Returns the database client, or null when DATABASE_URL is not set. */
export const getDb = async (): Promise<postgres.Sql | null> => {
  if (!env.DATABASE_URL) return null;
  sql ??= postgres(env.DATABASE_URL);
  const db = sql;
  ready ??= migrate(db).catch((error) => {
    ready = null; // retry on the next call instead of caching the failure
    throw error;
  });
  await ready;
  return db;
};
