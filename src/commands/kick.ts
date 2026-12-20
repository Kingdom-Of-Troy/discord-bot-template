import {
  type ChatInputCommandInteraction,
  PermissionFlagsBits,
  SlashCommandBuilder
} from 'discord.js';
import type { Command } from '@/types';
import { checkHierarchy, reply } from '@/utils/moderation';

export const command: Command<ChatInputCommandInteraction> = {
  data: new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Kick a member from the server.')
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .setContexts(0)
    .addUserOption((o) =>
      o.setName('user').setDescription('Member to kick').setRequired(true)
    )
    .addStringOption((o) => o.setName('reason').setDescription('Reason')),
  execute: async (interaction) => {
    const member = interaction.options.getMember('user');
    if (!member || !('kickable' in member))
      return void (await reply(
        interaction,
        'Member not found in this server.'
      ));
    const err = checkHierarchy(interaction, member);
    if (err || !member.kickable)
      return void (await reply(
        interaction,
        err ?? 'I cannot kick that member.'
      ));
    const reason = interaction.options.getString('reason') ?? undefined;
    await member.kick(reason);
    await reply(interaction, `Kicked ${member.user.tag}.`);
  }
};
