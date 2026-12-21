import postgres from 'postgres';
import { env } from '@/env';

let sql: postgres.Sql | null = null;
let ready: Promise<unknown> | null = null;

/** Returns the database client, or null when DATABASE_URL is not set. */
export const getDb = async (): Promise<postgres.Sql | null> => {
  if (!env.DATABASE_URL) return null;
  sql ??= postgres(env.DATABASE_URL);
  const db = sql;
  ready ??= db`
    CREATE TABLE IF NOT EXISTS warnings (
      id SERIAL PRIMARY KEY,
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      moderator_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  await ready;
  return db;
};
