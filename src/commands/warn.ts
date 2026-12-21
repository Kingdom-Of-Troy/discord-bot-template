import {
  type ChatInputCommandInteraction,
  PermissionFlagsBits,
  SlashCommandBuilder
} from 'discord.js';
import type { Command } from '@/types';
import { getDb } from '@/utils/db';
import { checkHierarchy, reply } from '@/utils/moderation';

export const command: Command<ChatInputCommandInteraction> = {
  data: new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Warn a member.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setContexts(0)
    .addUserOption((o) =>
      o.setName('user').setDescription('Member to warn').setRequired(true)
    )
    .addStringOption((o) =>
      o.setName('reason').setDescription('Reason').setRequired(true)
    ),
  execute: async (interaction) => {
    const db = await getDb();
    if (!db)
      return void (await reply(
        interaction,
        'Warnings are unavailable: no database configured.'
      ));
    const member = interaction.options.getMember('user');
    if (!member || !('kickable' in member))
      return void (await reply(
        interaction,
        'Member not found in this server.'
      ));
    const err = checkHierarchy(interaction, member);
    if (err) return void (await reply(interaction, err));
    const reason = interaction.options.getString('reason', true);
    await db`INSERT INTO warnings (guild_id, user_id, moderator_id, reason)
      VALUES (${interaction.guildId}, ${member.id}, ${interaction.user.id}, ${reason})`;
    const [row] = await db`SELECT count(*)::int AS n FROM warnings
      WHERE guild_id = ${interaction.guildId} AND user_id = ${member.id}`;
    await reply(
      interaction,
      `Warned ${member.user.tag}: ${reason} (${row?.n ?? 1} warning(s) total).`
    );
  }
};
