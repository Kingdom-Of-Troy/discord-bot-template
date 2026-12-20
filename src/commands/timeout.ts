import {
  type ChatInputCommandInteraction,
  PermissionFlagsBits,
  SlashCommandBuilder
} from 'discord.js';
import type { Command } from '@/types';
import { checkHierarchy, reply } from '@/utils/moderation';

export const command: Command<ChatInputCommandInteraction> = {
  data: new SlashCommandBuilder()
    .setName('timeout')
    .setDescription('Time out a member, or remove a timeout (minutes = 0).')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setContexts(0)
    .addUserOption((o) =>
      o.setName('user').setDescription('Member').setRequired(true)
    )
    .addIntegerOption((o) =>
      o
        .setName('minutes')
        .setDescription('Duration in minutes (0 removes; max 40320)')
        .setMinValue(0)
        .setMaxValue(40320)
        .setRequired(true)
    )
    .addStringOption((o) => o.setName('reason').setDescription('Reason')),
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
        err ?? 'I cannot time out that member.'
      ));
    const minutes = interaction.options.getInteger('minutes', true);
    const reason = interaction.options.getString('reason') ?? undefined;
    await member.timeout(minutes === 0 ? null : minutes * 60_000, reason);
    await reply(
      interaction,
      minutes === 0
        ? `Removed timeout from ${member.user.tag}.`
        : `Timed out ${member.user.tag} for ${minutes} minute(s).`
    );
  }
};
