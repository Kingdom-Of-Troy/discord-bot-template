import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  type Client,
  Colors,
  DiscordAPIError,
  EmbedBuilder,
  type Message,
  RESTJSONErrorCodes,
  TimestampStyles,
  time,
  type User
} from 'discord.js';
import { env } from '@/env';
import { logger } from '@/utils/logger';

const log = logger.child({ name: 'utils/bans' });

/** Official ban appeal form. Included in every ban DM and every ban log entry. */
export const APPEAL_URL = 'https://dyno.gg/form/8abc91e2';
export const SERVER_NAME = 'Real Madrid';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const UNITS = { m: MINUTE, h: HOUR, d: DAY, w: 7 * DAY } as const;
const MAX_TEMP_BAN_MS = 365 * DAY;

/** Parses "30m", "12h", "7d" or "2w" into milliseconds (1 minute to 365 days), else null. */
export const parseDuration = (input: string): number | null => {
  const match = /^(\d+)\s*([mhdw])$/i.exec(input.trim());
  const unit = match?.[2]?.toLowerCase() as keyof typeof UNITS | undefined;
  if (!match || !unit) return null;
  const ms = Number(match[1]) * UNITS[unit];
  return Number.isSafeInteger(ms) && ms >= MINUTE && ms <= MAX_TEMP_BAN_MS
    ? ms
    : null;
};

/** Formats milliseconds as "2 days 3 hours 5 minutes". */
export const formatDuration = (ms: number): string => {
  let minutes = Math.round(ms / MINUTE);
  const parts: string[] = [];
  for (const [label, size] of [
    ['day', 1440],
    ['hour', 60],
    ['minute', 1]
  ] as const) {
    const count = Math.floor(minutes / size);
    if (count > 0) parts.push(`${count} ${label}${count === 1 ? '' : 's'}`);
    minutes -= count * size;
  }
  return parts.join(' ') || '0 minutes';
};

export type BanCase = {
  /** Display ID, for example "#42". */
  caseId: string;
  user: User;
  moderator: User;
  reason: string;
  bannedAt: Date;
  /** Null for permanent bans. */
  expiresAt: Date | null;
  durationMs: number | null;
};

type TemporaryBan = BanCase & { expiresAt: Date; durationMs: number };

const isTemporary = (c: BanCase): c is TemporaryBan =>
  c.expiresAt !== null && c.durationMs !== null;

const full = (date: Date) => time(date, TimestampStyles.LongDateTime);
const relative = (date: Date) => time(date, TimestampStyles.RelativeTime);

/** The DM sent to a banned member: embed plus a link button to the appeal form. */
export const buildBanDm = (c: BanCase) => {
  const lines = isTemporary(c)
    ? [
        `You have been temporarily banned from **${SERVER_NAME}** for **${formatDuration(c.durationMs)}**.`,
        `Your ban expires on ${full(c.expiresAt)} (${relative(c.expiresAt)}). You can submit an appeal through the official form at any time before it expires.`
      ]
    : [
        `You have been **permanently banned** from **${SERVER_NAME}**. This ban does not expire.`,
        'If you believe this was a mistake, or you would like the ban reviewed, you can appeal it through the official form.'
      ];
  lines.push(
    `**Ban appeal form:** ${APPEAL_URL}`,
    'Submitting an appeal does not lift your ban. Every appeal is reviewed by authorised staff, and you will only be unbanned if they approve it.'
  );

  const embed = new EmbedBuilder()
    .setTitle(`You have been banned from ${SERVER_NAME}`)
    .setColor(Colors.Red)
    .setDescription(lines.join('\n\n'))
    .addFields(
      { name: 'Server', value: SERVER_NAME, inline: true },
      {
        name: 'Ban Type',
        value: isTemporary(c)
          ? `Temporary (${formatDuration(c.durationMs)})`
          : 'Permanent',
        inline: true
      },
      { name: 'Case ID', value: c.caseId, inline: true },
      { name: 'Reason', value: c.reason },
      { name: 'Moderator', value: c.moderator.tag, inline: true },
      { name: 'Ban Date', value: full(c.bannedAt), inline: true },
      ...(isTemporary(c)
        ? [
            {
              name: 'Unban Date',
              value: `${full(c.expiresAt)} (${relative(c.expiresAt)})`,
              inline: true
            }
          ]
        : [])
    )
    .setTimestamp(c.bannedAt);

  const button = new ButtonBuilder()
    .setLabel('Submit Ban Appeal')
    .setStyle(ButtonStyle.Link)
    .setURL(APPEAL_URL);

  return {
    embeds: [embed],
    components: [new ActionRowBuilder<ButtonBuilder>().addComponents(button)]
  };
};

export type DmResult =
  | { delivered: true; message: Message }
  | { delivered: false; reason: string };

/** Sends the ban DM. Never throws: a failure is returned so it can be logged. */
export const sendBanDm = async (c: BanCase): Promise<DmResult> => {
  try {
    const message = await c.user.send(buildBanDm(c));
    return { delivered: true, message };
  } catch (error) {
    const closed =
      error instanceof DiscordAPIError &&
      error.code === RESTJSONErrorCodes.CannotSendMessagesToThisUser;
    const reason = closed
      ? 'The member has DMs disabled or has blocked the bot.'
      : `Discord error: ${error instanceof Error ? error.message : String(error)}`;
    log.warn({ caseId: c.caseId, userId: c.user.id, reason }, 'Ban DM failed');
    return { delivered: false, reason };
  }
};

/** The moderation log entry for a ban, including whether the member was notified. */
export const buildBanLog = (c: BanCase, dm: DmResult) =>
  new EmbedBuilder()
    .setTitle(`Member banned | Case ${c.caseId}`)
    .setColor(Colors.Red)
    .setThumbnail(c.user.displayAvatarURL())
    .addFields(
      {
        name: 'Member',
        value: `${c.user.tag}\n<@${c.user.id}>\nID: ${c.user.id}`,
        inline: true
      },
      {
        name: 'Moderator',
        value: `${c.moderator.tag}\n<@${c.moderator.id}>`,
        inline: true
      },
      { name: 'Case ID', value: c.caseId, inline: true },
      {
        name: 'Ban Type',
        value: isTemporary(c)
          ? `Temporary (${formatDuration(c.durationMs)})`
          : 'Permanent',
        inline: true
      },
      ...(isTemporary(c)
        ? [
            {
              name: 'Unban Date',
              value: `${full(c.expiresAt)} (${relative(c.expiresAt)})`,
              inline: true
            }
          ]
        : []),
      { name: 'Reason', value: c.reason },
      { name: 'Appeal Form', value: APPEAL_URL },
      {
        name: 'DM Notification',
        value: dm.delivered ? 'Delivered' : `**FAILED**: ${dm.reason}`
      }
    )
    .setTimestamp(c.bannedAt);

export type LogResult = { ok: true } | { ok: false; reason: string };

/** Posts an embed to the moderation log channel. Never throws. */
export const sendModLog = async (
  client: Client,
  embed: EmbedBuilder
): Promise<LogResult> => {
  const channelId = env.MOD_LOG_CHANNEL_ID;
  if (!channelId)
    return { ok: false, reason: 'MOD_LOG_CHANNEL_ID is not set.' };
  try {
    const channel = await client.channels.fetch(channelId);
    if (!channel?.isSendable())
      return {
        ok: false,
        reason: 'The configured log channel is not a channel I can send to.'
      };
    await channel.send({ embeds: [embed] });
    return { ok: true };
  } catch (error) {
    log.error({ err: error }, 'Failed to post to the moderation log channel');
    return {
      ok: false,
      reason: error instanceof Error ? error.message : String(error)
    };
  }
};
