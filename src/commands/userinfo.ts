import {
  type ChatInputCommandInteraction,
  Colors,
  EmbedBuilder,
  MessageFlags,
  SlashCommandBuilder,
  time
} from 'discord.js';
import type { Command } from '@/types';

export const command: Command<ChatInputCommandInteraction> = {
  data: new SlashCommandBuilder()
    .setName('userinfo')
    .setDescription('Show information about a user.')
    .addUserOption((o) => o.setName('user').setDescription('User')),
  execute: async (interaction) => {
    const user = interaction.options.getUser('user') ?? interaction.user;
    const member = interaction.options.getMember('user') ?? interaction.member;
    const embed = new EmbedBuilder()
      .setTitle(user.tag)
      .setColor(Colors.Blurple)
      .setThumbnail(user.displayAvatarURL())
      .addFields(
        { name: 'ID', value: user.id, inline: true },
        { name: 'Created', value: time(user.createdAt, 'R'), inline: true }
      );
    if (member && 'joinedAt' in member && member.joinedAt)
      embed.addFields({
        name: 'Joined',
        value: time(member.joinedAt, 'R'),
        inline: true
      });
    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  }
};
