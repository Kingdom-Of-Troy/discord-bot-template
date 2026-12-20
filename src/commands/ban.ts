import {
  type ChatInputCommandInteraction,
  PermissionFlagsBits,
  SlashCommandBuilder
} from 'discord.js';
import type { Command } from '@/types';
import { checkHierarchy, reply } from '@/utils/moderation';

export const command: Command<ChatInputCommandInteraction> = {
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Ban a user from the server.')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .setContexts(0)
    .addUserOption((o) =>
      o.setName('user').setDescription('User to ban').setRequired(true)
    )
    .addStringOption((o) => o.setName('reason').setDescription('Reason'))
    .addIntegerOption((o) =>
      o
        .setName('delete_days')
        .setDescription('Days of messages to delete (0-7)')
        .setMinValue(0)
        .setMaxValue(7)
    ),
  execute: async (interaction) => {
    const user = interaction.options.getUser('user', true);
    const member = interaction.options.getMember('user');
    if (member && 'bannable' in member) {
      const err = checkHierarchy(interaction, member);
      if (err || !member.bannable)
        return void (await reply(
          interaction,
          err ?? 'I cannot ban that member.'
        ));
    } else if (user.id === interaction.user.id) {
      return void (await reply(interaction, 'You cannot moderate yourself.'));
    }
    const reason = interaction.options.getString('reason') ?? undefined;
    const days = interaction.options.getInteger('delete_days') ?? 0;
    await interaction.guild?.members.ban(user, {
      reason,
      deleteMessageSeconds: days * 86400
    });
    await reply(interaction, `Banned ${user.tag}.`);
  }
};
