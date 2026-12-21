import {
  type Client,
  Colors,
  DiscordAPIError,
  EmbedBuilder,
  RESTJSONErrorCodes
} from 'discord.js';
import { sendModLog } from '@/utils/bans';
import { getDb } from '@/utils/db';
import { logger } from '@/utils/logger';

const log = logger.child({ name: 'utils/ban-expiry' });

type DueCase = {
  id: number;
  guild_id: string;
  user_id: string;
  user_tag: string;
};

/**
 * Unbans members whose temporary ban has run out. This is the only automatic
 * unban: nothing here reacts to appeals, which staff review by hand.
 */
export const processExpiredBans = async (client: Client): Promise<void> => {
  const db = await getDb();
  if (!db) return;

  const due = await db<DueCase[]>`
    SELECT id, guild_id, user_id, user_tag FROM ban_cases
    WHERE active AND expires_at IS NOT NULL AND expires_at <= now()
    ORDER BY expires_at
    LIMIT 25
  `;

  for (const row of due) {
    const guild = client.guilds.cache.get(row.guild_id);
    if (!guild) {
      log.debug({ caseId: row.id }, 'Guild not available, skipping expiry');
      continue;
    }

    // Claim the case so two running instances never unban it twice.
    const [claimed] = await db<{ id: number }[]>`
      UPDATE ban_cases SET active = false WHERE id = ${row.id} AND active RETURNING id
    `;
    if (!claimed) continue;

    try {
      await guild.members.unban(
        row.user_id,
        `Temporary ban expired (Case #${row.id})`
      );
    } catch (error) {
      if (
        error instanceof DiscordAPIError &&
        error.code === RESTJSONErrorCodes.UnknownBan
      ) {
        log.info({ caseId: row.id }, 'Member was already unbanned');
        continue;
      }
      log.error({ err: error, caseId: row.id }, 'Failed to lift expired ban');
      await db`UPDATE ban_cases SET active = true WHERE id = ${row.id}`;
      continue;
    }

    log.info({ caseId: row.id, userId: row.user_id }, 'Temporary ban expired');
    await sendModLog(
      client,
      new EmbedBuilder()
        .setTitle(`Temporary ban expired | Case #${row.id}`)
        .setColor(Colors.Green)
        .addFields(
          {
            name: 'Member',
            value: `${row.user_tag}\n<@${row.user_id}>\nID: ${row.user_id}`,
            inline: true
          },
          { name: 'Case ID', value: `#${row.id}`, inline: true },
          {
            name: 'Action',
            value: 'Unbanned automatically because the temporary ban ended.'
          }
        )
        .setTimestamp()
    );
  }
};
