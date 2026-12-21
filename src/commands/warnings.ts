import {
  type ChatInputCommandInteraction,
  PermissionFlagsBits,
  SlashCommandBuilder
} from 'discord.js';
import type { Command } from '@/types';
import { getDb } from '@/utils/db';
import { reply } from '@/utils/moderation';

type Row = {
  id: number;
  moderator_id: string;
  reason: string;
  created_at: Date;
};

export const command: Command<ChatInputCommandInteraction> = {
  data: new SlashCommandBuilder()
    .setName('warnings')
    .setDescription("List a member's warnings, or clear them.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setContexts(0)
    .addSubcommand((s) =>
      s
        .setName('list')
        .setDescription('List warnings')
        .addUserOption((o) =>
          o.setName('user').setDescription('Member').setRequired(true)
        )
    )
    .addSubcommand((s) =>
      s
        .setName('clear')
        .setDescription('Delete all warnings for a member')
        .addUserOption((o) =>
          o.setName('user').setDescription('Member').setRequired(true)
        )
    ),
  execute: async (interaction) => {
    const db = await getDb();
    if (!db)
      return void (await reply(
        interaction,
        'Warnings are unavailable: no database configured.'
      ));
    const user = interaction.options.getUser('user', true);
    if (interaction.options.getSubcommand() === 'clear') {
      await db`DELETE FROM warnings WHERE guild_id = ${interaction.guildId} AND user_id = ${user.id}`;
      return void (await reply(
        interaction,
        `Cleared warnings for ${user.tag}.`
      ));
    }
    const rows: Row[] =
      await db`SELECT id, moderator_id, reason, created_at FROM warnings
      WHERE guild_id = ${interaction.guildId} AND user_id = ${user.id}
      ORDER BY created_at DESC LIMIT 10`;
    if (rows.length === 0)
      return void (await reply(interaction, `${user.tag} has no warnings.`));
    const lines = rows.map(
      (r) =>
        `#${r.id} <t:${Math.floor(new Date(r.created_at).getTime() / 1000)}:d> by <@${r.moderator_id}>: ${r.reason}`
    );
    await reply(
      interaction,
      `Warnings for ${user.tag} (latest 10):\n${lines.join('\n')}`
    );
  }
};
