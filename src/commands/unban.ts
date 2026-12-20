import {
  type ChatInputCommandInteraction,
  PermissionFlagsBits,
  SlashCommandBuilder
} from 'discord.js';
import type { Command } from '@/types';
import { reply } from '@/utils/moderation';

export const command: Command<ChatInputCommandInteraction> = {
  data: new SlashCommandBuilder()
    .setName('unban')
    .setDescription('Unban a user by ID.')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .setContexts(0)
    .addStringOption((o) =>
      o.setName('user_id').setDescription('ID of the user').setRequired(true)
    )
    .addStringOption((o) => o.setName('reason').setDescription('Reason')),
  execute: async (interaction) => {
    const id = interaction.options.getString('user_id', true).trim();
    const reason = interaction.options.getString('reason') ?? undefined;
    try {
      await interaction.guild?.members.unban(id, reason);
      await reply(interaction, `Unbanned <@${id}>.`);
    } catch {
      await reply(
        interaction,
        'That user is not banned (or the ID is invalid).'
      );
    }
  }
};
