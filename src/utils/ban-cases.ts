import type { User } from 'discord.js';
import { getDb } from '@/utils/db';
import { logger } from '@/utils/logger';

const log = logger.child({ name: 'utils/ban-cases' });

export type NewCase = {
  guildId: string;
  user: User;
  moderatorId: string;
  reason: string;
  bannedAt: Date;
  expiresAt: Date | null;
};

/** Inserts a case and returns its ID, or null when there is no database or the insert failed. */
export const createCase = async (input: NewCase): Promise<number | null> => {
  try {
    const db = await getDb();
    if (!db) return null;
    const [row] = await db<{ id: number }[]>`
      INSERT INTO ban_cases
        (guild_id, user_id, user_tag, moderator_id, reason, banned_at, expires_at)
      VALUES
        (${input.guildId}, ${input.user.id}, ${input.user.tag}, ${input.moderatorId},
         ${input.reason}, ${input.bannedAt}, ${input.expiresAt})
      RETURNING id
    `;
    return row?.id ?? null;
  } catch (error) {
    log.error({ err: error }, 'Failed to create ban case');
    return null;
  }
};

/** Removes a case whose ban never happened. */
export const discardCase = async (id: number): Promise<void> => {
  try {
    const db = await getDb();
    if (!db) return;
    await db`DELETE FROM ban_cases WHERE id = ${id}`;
  } catch (error) {
    log.error({ err: error, caseId: id }, 'Failed to discard ban case');
  }
};

/** Stores whether the member was notified, and retires older cases for the same member. */
export const finalizeCase = async (
  id: number,
  guildId: string,
  userId: string,
  dm: { delivered: boolean; reason?: string }
): Promise<void> => {
  try {
    const db = await getDb();
    if (!db) return;
    await db`
      UPDATE ban_cases
      SET dm_status = ${dm.delivered ? 'delivered' : 'failed'}, dm_error = ${dm.reason ?? null}
      WHERE id = ${id}
    `;
    await db`
      UPDATE ban_cases SET active = false
      WHERE guild_id = ${guildId} AND user_id = ${userId} AND id <> ${id} AND active
    `;
  } catch (error) {
    log.error({ err: error, caseId: id }, 'Failed to finalize ban case');
  }
};

/** Marks every active case for a member as closed, after a manual unban. */
export const closeCases = async (
  guildId: string,
  userId: string
): Promise<void> => {
  try {
    const db = await getDb();
    if (!db) return;
    await db`
      UPDATE ban_cases SET active = false
      WHERE guild_id = ${guildId} AND user_id = ${userId} AND active
    `;
  } catch (error) {
    log.error({ err: error, userId }, 'Failed to close ban cases');
  }
};
