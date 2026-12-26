import { Worker } from 'bullmq';
import { Redis } from 'ioredis';
import mongoose from 'mongoose';
import pino from 'pino';
import { QUEUE_NAMES } from '@birthdaywisher/constants';
import { env } from './config/env.js';

const logger = pino({ level: env.LOG_LEVEL });

async function bootstrap() {
  mongoose.set('strictQuery', true);
  try {
    await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    logger.info('Worker connected to MongoDB');
  } catch (err) {
    logger.warn({ err }, 'Worker could not connect to MongoDB on startup');
  }

  const connection = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    lazyConnect: true,
    retryStrategy(times) {
      if (times > 5) return null;
      return Math.min(times * 200, 2000);
    },
  });

  connection.on('error', (err) => {
    logger.warn({ err: err.message }, 'Worker Redis error');
  });

  const worker = new Worker(
    QUEUE_NAMES.BIRTHDAY_MESSAGES,
    async (job) => {
      const { scheduledMessageId } = job.data as { scheduledMessageId?: string };
      if (!scheduledMessageId || !mongoose.connection.db) {
        return { skipped: true, reason: 'Missing scheduledMessageId or DB' };
      }

      const db = mongoose.connection.db;
      const msg = await db
        .collection('scheduledmessages')
        .findOne({ _id: new mongoose.Types.ObjectId(scheduledMessageId) });

      if (!msg) {
        return { skipped: true, reason: 'ScheduledMessage not found' };
      }

      // Idempotency guard: never re-send if already submitted/sent/delivered/cancelled
      if (msg.providerMessageId || !['queued'].includes(String(msg.status))) {
        logger.info(
          { scheduledMessageId, status: msg.status },
          'Skipping job: message not in queued state or already has providerMessageId'
        );
        return { skipped: true, status: msg.status };
      }

      // Personal WhatsApp safety guard
      if (msg.whatsappAccountType === 'personal') {
        await db.collection('scheduledmessages').updateOne(
          { _id: msg._id },
          { $set: { status: 'pending', sendingMode: 'manual_reminder', updatedAt: new Date() } }
        );
        return { convertedToPersonalReminder: true };
      }

      // WhatsApp Business Cloud API dispatch will be wired in Phase 8.
      logger.info({ jobId: job.id, scheduledMessageId }, 'Processed business message job');
      return { processed: true, jobId: job.id };
    },
    {
      connection,
      concurrency: 5,
    }
  );

  worker.on('completed', (job) => {
    logger.info({ jobId: job.id }, 'Job completed');
  });

  worker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err: err.message }, 'Job failed');
  });

  logger.info(`BirthdayWisher Worker initialized for queue: ${QUEUE_NAMES.BIRTHDAY_MESSAGES}`);

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down worker');
    await worker.close();
    await connection.quit().catch(() => undefined);
    await mongoose.disconnect().catch(() => undefined);
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void bootstrap();
