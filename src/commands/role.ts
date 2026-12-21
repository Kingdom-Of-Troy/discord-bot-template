import {
  type ChatInputCommandInteraction,
  PermissionFlagsBits,
  SlashCommandBuilder
} from 'discord.js';
import type { Command } from '@/types';
import { checkHierarchy, reply } from '@/utils/moderation';

export const command: Command<ChatInputCommandInteraction> = {
  data: new SlashCommandBuilder()
    .setName('role')
    .setDescription('Add or remove a role from a member.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .setContexts(0)
    .addSubcommand((s) =>
      s
        .setName('add')
        .setDescription('Give a role')
        .addUserOption((o) =>
          o.setName('user').setDescription('Member').setRequired(true)
        )
        .addRoleOption((o) =>
          o.setName('role').setDescription('Role').setRequired(true)
        )
    )
    .addSubcommand((s) =>
      s
        .setName('remove')
        .setDescription('Take a role')
        .addUserOption((o) =>
          o.setName('user').setDescription('Member').setRequired(true)
        )
        .addRoleOption((o) =>
          o.setName('role').setDescription('Role').setRequired(true)
        )
    ),
  execute: async (interaction) => {
    const member = interaction.options.getMember('user');
    const role = interaction.options.getRole('role', true);
    if (!member || !('kickable' in member) || !('permissions' in role))
      return void (await reply(interaction, 'Member or role not found.'));
    const err = checkHierarchy(interaction, member);
    const me = interaction.guild?.members.me;
    if (err) return void (await reply(interaction, err));
    if (!me || role.position >= me.roles.highest.position || role.managed)
      return void (await reply(interaction, 'I cannot manage that role.'));
    if (interaction.options.getSubcommand() === 'add') {
      await member.roles.add(role.id);
      await reply(interaction, `Added ${role.name} to ${member.user.tag}.`);
    } else {
      await member.roles.remove(role.id);
      await reply(interaction, `Removed ${role.name} from ${member.user.tag}.`);
    }
  }
};
