import {
  type ChatInputCommandInteraction,
  type GuildMember,
  MessageFlags
} from 'discord.js';

export const reply = (
  interaction: ChatInputCommandInteraction,
  content: string
) => interaction.reply({ content, flags: MessageFlags.Ephemeral });

/** Returns an error message if the moderator or bot cannot act on the target, else null. */
export const checkHierarchy = (
  interaction: ChatInputCommandInteraction,
  target: GuildMember
): string | null => {
  const moderator = interaction.member as GuildMember | null;
  const me = interaction.guild?.members.me;
  if (target.id === interaction.user.id) return 'You cannot moderate yourself.';
  if (target.id === interaction.guild?.ownerId)
    return 'You cannot moderate the server owner.';
  if (
    moderator &&
    interaction.guild?.ownerId !== moderator.id &&
    target.roles.highest.position >= moderator.roles.highest.position
  )
    return 'That member has a role equal to or higher than yours.';
  if (!me || target.roles.highest.position >= me.roles.highest.position)
    return 'That member has a role equal to or higher than mine.';
  return null;
};
