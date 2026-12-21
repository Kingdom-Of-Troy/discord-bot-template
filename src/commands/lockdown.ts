import {
  type ChatInputCommandInteraction,
  PermissionFlagsBits,
  SlashCommandBuilder
} from 'discord.js';
import type { Command } from '@/types';
import { reply } from '@/utils/moderation';

export const command: Command<ChatInputCommandInteraction> = {
  data: new SlashCommandBuilder()
    .setName('lockdown')
    .setDescription('Lock or unlock this channel for @everyone.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .setContexts(0)
    .addBooleanOption((o) =>
      o
        .setName('lock')
        .setDescription('true = lock, false = unlock')
        .setRequired(true)
    ),
  execute: async (interaction) => {
    const channel = interaction.channel;
    const guild = interaction.guild;
    if (!guild || !channel || !('permissionOverwrites' in channel))
      return void (await reply(interaction, 'Cannot lock this channel.'));
    const lock = interaction.options.getBoolean('lock', true);
    await channel.permissionOverwrites.edit(guild.roles.everyone, {
      SendMessages: lock ? false : null
    });
    await reply(interaction, lock ? 'Channel locked.' : 'Channel unlocked.');
  }
};
