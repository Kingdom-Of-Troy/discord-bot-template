import {
  type ChatInputCommandInteraction,
  PermissionFlagsBits,
  SlashCommandBuilder
} from 'discord.js';
import type { Command } from '@/types';
import { reply } from '@/utils/moderation';

export const command: Command<ChatInputCommandInteraction> = {
  data: new SlashCommandBuilder()
    .setName('slowmode')
    .setDescription('Set slowmode in this channel (0 turns it off).')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .setContexts(0)
    .addIntegerOption((o) =>
      o
        .setName('seconds')
        .setDescription('Seconds between messages (0-21600)')
        .setMinValue(0)
        .setMaxValue(21600)
        .setRequired(true)
    ),
  execute: async (interaction) => {
    const channel = interaction.channel;
    if (!channel || !('setRateLimitPerUser' in channel))
      return void (await reply(interaction, 'Cannot set slowmode here.'));
    const seconds = interaction.options.getInteger('seconds', true);
    await channel.setRateLimitPerUser(seconds);
    await reply(
      interaction,
      seconds === 0 ? 'Slowmode disabled.' : `Slowmode set to ${seconds}s.`
    );
  }
};
