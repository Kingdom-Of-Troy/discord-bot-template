import {
  type ChatInputCommandInteraction,
  PermissionFlagsBits,
  SlashCommandBuilder
} from 'discord.js';
import type { Command } from '@/types';
import { closeCases } from '@/utils/ban-cases';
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
    const guild = interaction.guild;
    const id = interaction.options.getString('user_id', true).trim();
    const reason = interaction.options.getString('reason') ?? undefined;
    try {
      await guild?.members.unban(id, reason);
    } catch {
      return void (await reply(
        interaction,
        'That user is not banned (or the ID is invalid).'
      ));
    }
    // Stops an older temporary ban from lifting a later ban on its own.
    if (guild) await closeCases(guild.id, id);
    await reply(interaction, `Unbanned <@${id}>.`);
  }
};
