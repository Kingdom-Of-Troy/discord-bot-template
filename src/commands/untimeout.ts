import {
  type ChatInputCommandInteraction,
  PermissionFlagsBits,
  SlashCommandBuilder
} from 'discord.js';
import type { Command } from '@/types';
import { checkHierarchy, reply } from '@/utils/moderation';

export const command: Command<ChatInputCommandInteraction> = {
  data: new SlashCommandBuilder()
    .setName('untimeout')
    .setDescription('Remove a timeout from a member.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setContexts(0)
    .addUserOption((o) =>
      o.setName('user').setDescription('Member').setRequired(true)
    ),
  execute: async (interaction) => {
    const member = interaction.options.getMember('user');
    if (!member || !('moderatable' in member))
      return void (await reply(
        interaction,
        'Member not found in this server.'
      ));
    const err = checkHierarchy(interaction, member);
    if (err || !member.moderatable)
      return void (await reply(
        interaction,
        err ?? 'I cannot modify that member.'
      ));
    await member.timeout(null);
    await reply(interaction, `Removed timeout from ${member.user.tag}.`);
  }
};
