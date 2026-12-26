import { Queue } from 'bullmq';
import { Redis } from 'ioredis';
import mongoose from 'mongoose';
import pino from 'pino';
import {
  QUEUE_NAMES,
  STARTER_WISH_TEMPLATES,
  type LeapYearFallback,
  type MessageStatus,
  type SendingMode,
  type WhatsAppAccountType,
} from '@birthdaywisher/constants';
import {
  buildBirthdayIdempotencyKey,
  buildWhatsAppPrefilledLink,
  isBirthdayOnDate,
  parseZonedDate,
  renderWishTemplate,
  toZonedDayjs,
} from '@birthdaywisher/utils';
import { env } from './config/env.js';

const logger = pino({ level: env.LOG_LEVEL });

async function bootstrap() {
  mongoose.set('strictQuery', true);
  try {
    await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    logger.info('Scheduler connected to MongoDB');
  } catch (err) {
    logger.warn({ err }, 'Scheduler could not connect to MongoDB on startup');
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
    logger.warn({ err: err.message }, 'Scheduler Redis error');
  });

  const messageQueue = new Queue(QUEUE_NAMES.BIRTHDAY_MESSAGES, {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: 500,
      removeOnFail: 1000,
    },
  });

  const reconcileAllUsers = async () => {
    if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
      logger.debug('Skipping reconciliation: MongoDB not connected');
      return;
    }

    const db = mongoose.connection.db;
    const users = await db
      .collection('users')
      .find({ status: 'active', globalAutomationPaused: { $ne: true } })
      .toArray();

    const now = new Date();

    for (const user of users) {
      const userId = user._id;
      const timezone = String(user.timezone || 'Asia/Kolkata');
      const leapYearFallback = (user.leapYearFallback || 'feb_28') as LeapYearFallback;
      const defaultSendTime = String(user.defaultSendTime || '08:00');
      const localNow = toZonedDayjs(now, timezone);
      const birthdayYear = localNow.year();
      const localDateStr = localNow.format('YYYY-MM-DD');

      const contacts = await db
        .collection('contacts')
        .find({ userId, deletedAt: null, enabled: true })
        .toArray();

      if (contacts.length === 0) continue;

      const templates = await db
        .collection('wishtemplates')
        .find({ userId, deletedAt: null })
        .toArray();
      const defaultTpl = templates.find((t) => t.isDefault) ?? templates[0];
      const fallbackContent = String(defaultTpl?.content || STARTER_WISH_TEMPLATES[0].content);
      const tplMap = new Map(templates.map((t) => [t._id.toString(), String(t.content)]));

      for (const contact of contacts) {
        const isToday = isBirthdayOnDate(
          Number(contact.birthdayMonth),
          Number(contact.birthdayDay),
          now,
          timezone,
          leapYearFallback
        );
        if (!isToday) continue;

        const idempotencyKey = buildBirthdayIdempotencyKey(
          userId.toString(),
          contact._id.toString(),
          birthdayYear
        );

        const existing = await db
          .collection('scheduledmessages')
          .findOne({ idempotencyKey });
        if (existing) continue;

        const tplContent =
          (contact.preferredTemplateId && tplMap.get(String(contact.preferredTemplateId))) ||
          fallbackContent;

        const renderedMessage = renderWishTemplate(tplContent, {
          fullName: String(contact.fullName),
          firstName: String(contact.firstName || ''),
          birthYear: contact.birthYear ? Number(contact.birthYear) : null,
          targetYear: birthdayYear,
          relationship: contact.relationship ? String(contact.relationship) : undefined,
          senderName: String(user.name || ''),
        });

        const whatsappAccountType = 'personal' as WhatsAppAccountType;
        let effectiveMode = (contact.sendingMode || 'manual_reminder') as SendingMode;
        let status = 'pending' as MessageStatus;
        let failureReason: string | undefined;
        let prefilledLink: string | undefined;

        if (contact.consentStatus === 'opted_out') {
          status = 'skipped';
          failureReason = 'Contact has opted out of WhatsApp messages';
        } else if (whatsappAccountType === 'personal') {
          if (effectiveMode === 'automatic') effectiveMode = 'manual_reminder';
          status = effectiveMode === 'manual_approval' ? 'awaiting_approval' : 'pending';
          prefilledLink = buildWhatsAppPrefilledLink(String(contact.phoneNumber), renderedMessage);
        } else {
          status = effectiveMode === 'automatic' ? 'queued' : 'awaiting_approval';
        }

        const sendTime = String(contact.customSendTime || defaultSendTime);
        const [hh = '08', mm = '00'] = sendTime.split(':');
        const scheduledFor = parseZonedDate(localDateStr, timezone)
          .hour(Number(hh))
          .minute(Number(mm))
          .second(0)
          .toDate();

        try {
          const insertRes = await db.collection('scheduledmessages').insertOne({
            userId,
            contactId: contact._id,
            whatsappAccountType,
            sendingMode: effectiveMode,
            status,
            scheduledFor,
            birthdayYear,
            idempotencyKey,
            renderedMessage,
            prefilledLink,
            failureReason,
            createdAt: new Date(),
            updatedAt: new Date(),
          });

          await db.collection('messagelogs').insertOne({
            userId,
            scheduledMessageId: insertRes.insertedId,
            contactId: contact._id,
            event: status === 'skipped' ? 'skipped' : 'created',
            details: failureReason ?? `Scheduled by scheduler in ${effectiveMode} mode`,
            createdAt: new Date(),
            updatedAt: new Date(),
          });

          if (status === 'queued' && connection.status === 'ready') {
            await messageQueue.add(
              'send-birthday-message',
              { scheduledMessageId: insertRes.insertedId.toString(), idempotencyKey },
              { jobId: idempotencyKey }
            );
          }
        } catch (err: unknown) {
          if ((err as { code?: number })?.code === 11000) continue;
          logger.error({ err }, 'Failed to schedule birthday message');
        }
      }
    }
  };

  void reconcileAllUsers();
  const timer = setInterval(() => {
    void reconcileAllUsers();
  }, env.SCHEDULER_INTERVAL_MS);

  logger.info(
    { intervalMs: env.SCHEDULER_INTERVAL_MS },
    'BirthdayWisher Scheduler service initialized'
  );

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down scheduler');
    clearInterval(timer);
    await messageQueue.close();
    await connection.quit().catch(() => undefined);
    await mongoose.disconnect().catch(() => undefined);
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void bootstrap();
