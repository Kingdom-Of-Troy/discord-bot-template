import {
  type ChatInputCommandInteraction,
  PermissionFlagsBits,
  SlashCommandBuilder
} from 'discord.js';
import type { Command } from '@/types';
import { reply } from '@/utils/moderation';

export const command: Command<ChatInputCommandInteraction> = {
  data: new SlashCommandBuilder()
    .setName('purge')
    .setDescription('Bulk delete recent messages (under 14 days old).')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .setContexts(0)
    .addIntegerOption((o) =>
      o
        .setName('amount')
        .setDescription('Number of messages (1-100)')
        .setMinValue(1)
        .setMaxValue(100)
        .setRequired(true)
    ),
  execute: async (interaction) => {
    const channel = interaction.channel;
    if (!channel || !('bulkDelete' in channel))
      return void (await reply(interaction, 'Cannot purge in this channel.'));
    const amount = interaction.options.getInteger('amount', true);
    const deleted = await channel.bulkDelete(amount, true);
    await reply(interaction, `Deleted ${deleted.size} message(s).`);
  }
};
