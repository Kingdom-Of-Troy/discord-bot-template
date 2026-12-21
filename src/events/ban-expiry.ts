import { Events } from 'discord.js';
import { env } from '@/env';
import type { Event } from '@/types';
import { processExpiredBans } from '@/utils/ban-expiry';
import { logger } from '@/utils/logger';

const log = logger.child({ name: 'events/ban-expiry' });

const CHECK_INTERVAL_MS = 60_000;

export const event: Event<Events.ClientReady> = {
  name: Events.ClientReady,
  runOnce: true,
  execute: async (client) => {
    if (!env.DATABASE_URL) {
      log.warn('DATABASE_URL is not set: temporary bans will not expire.');
      return;
    }

    let running = false;
    const check = async () => {
      if (running) return;
      running = true;
      try {
        await processExpiredBans(client);
      } catch (error) {
        log.error({ err: error }, 'Ban expiry check failed');
      } finally {
        running = false;
      }
    };

    await check();
    setInterval(check, CHECK_INTERVAL_MS);
  }
};
