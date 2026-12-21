import {
  type ChatInputCommandInteraction,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder
} from 'discord.js';
import { env } from '@/env';
import type { Command } from '@/types';
import { createCase, discardCase, finalizeCase } from '@/utils/ban-cases';
import {
  type BanCase,
  buildBanLog,
  formatDuration,
  parseDuration,
  sendBanDm,
  sendModLog
} from '@/utils/bans';
import { logger } from '@/utils/logger';
import { checkHierarchy } from '@/utils/moderation';

const log = logger.child({ name: 'commands/ban' });

export const command: Command<ChatInputCommandInteraction> = {
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription(
      'Ban a user. The member is DMed the reason and the appeal form.'
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .setContexts(0)
    .addUserOption((o) =>
      o.setName('user').setDescription('User to ban').setRequired(true)
    )
    .addStringOption((o) =>
      o.setName('reason').setDescription('Reason').setMaxLength(500)
    )
    .addStringOption((o) =>
      o
        .setName('duration')
        .setDescription(
          'Leave empty for a permanent ban. Examples: 30m, 12h, 7d, 2w'
        )
        .setMaxLength(10)
    )
    .addIntegerOption((o) =>
      o
        .setName('delete_days')
        .setDescription('Days of messages to delete (0-7)')
        .setMinValue(0)
        .setMaxValue(7)
    ),
  execute: async (interaction) => {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const say = async (content: string) => {
      await interaction.editReply({ content });
    };

    const guild = interaction.guild;
    if (!guild) return say('This command only works in a server.');

    const user = interaction.options.getUser('user', true);
    const member = interaction.options.getMember('user');
    if (member && 'bannable' in member) {
      const err = checkHierarchy(interaction, member);
      if (err || !member.bannable)
        return say(err ?? 'I cannot ban that member.');
    } else if (user.id === interaction.user.id) {
      return say('You cannot moderate yourself.');
    }

    const reason =
      interaction.options.getString('reason')?.trim() || 'No reason provided';
    const days = interaction.options.getInteger('delete_days') ?? 0;
    const durationInput = interaction.options.getString('duration');
    let durationMs: number | null = null;
    if (durationInput) {
      durationMs = parseDuration(durationInput);
      if (durationMs === null)
        return say(
          'Invalid duration. Use a number and a unit, like 30m, 12h, 7d or 2w (1 minute to 365 days).'
        );
      if (!env.DATABASE_URL)
        return say(
          'Temporary bans need the database to track when they expire, and none is configured. Nothing was done.'
        );
    }

    const alreadyBanned = await guild.bans
      .fetch({ user, force: true })
      .then(() => true)
      .catch(() => false);
    if (alreadyBanned) return say(`${user.tag} is already banned.`);

    const bannedAt = new Date();
    const expiresAt = durationMs
      ? new Date(bannedAt.getTime() + durationMs)
      : null;

    const caseNumber = await createCase({
      guildId: guild.id,
      user,
      moderatorId: interaction.user.id,
      reason,
      bannedAt,
      expiresAt
    });
    if (durationMs && caseNumber === null)
      return say(
        'I could not record this temporary ban in the database, so I did not ban anyone.'
      );

    const ban: BanCase = {
      caseId:
        caseNumber !== null
          ? `#${caseNumber}`
          : `NODB-${bannedAt.getTime().toString(36).toUpperCase()}`,
      user,
      moderator: interaction.user,
      reason,
      bannedAt,
      expiresAt,
      durationMs
    };

    // The member shares no server with the bot once banned, so DM first.
    const dm = await sendBanDm(ban);

    try {
      await guild.members.ban(user, {
        reason:
          `${reason} | ${ban.caseId} | Moderator: ${interaction.user.tag}`.slice(
            0,
            512
          ),
        deleteMessageSeconds: days * 86400
      });
    } catch (error) {
      log.error({ err: error, caseId: ban.caseId }, 'Ban failed after DM');
      if (caseNumber !== null) await discardCase(caseNumber);
      let note = '';
      if (dm.delivered) {
        const removed = await dm.message.delete().then(
          () => true,
          () => false
        );
        note = removed
          ? ' I removed the notification DM I had sent.'
          : ' The notification DM had already been sent and I could not remove it.';
      }
      return say(`The ban failed, so ${user.tag} is not banned.${note}`);
    }

    if (caseNumber !== null)
      await finalizeCase(
        caseNumber,
        guild.id,
        user.id,
        dm.delivered
          ? { delivered: true }
          : { delivered: false, reason: dm.reason }
      );

    const logged = await sendModLog(interaction.client, buildBanLog(ban, dm));
    if (!logged.ok)
      log.warn({ caseId: ban.caseId, reason: logged.reason }, 'Ban not logged');

    const type = durationMs
      ? `temporary, ${formatDuration(durationMs)}`
      : 'permanent';
    await say(
      [
        `Banned ${user.tag} (${ban.caseId}, ${type}).`,
        dm.delivered
          ? 'DM notification: delivered, with the appeal form.'
          : `DM notification: not delivered. ${dm.reason}`,
        logged.ok
          ? 'Moderation log: posted.'
          : `Moderation log: NOT posted. ${logged.reason}`
      ].join('\n')
    );
  }
};
