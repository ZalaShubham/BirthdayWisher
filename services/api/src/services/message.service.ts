import mongoose from 'mongoose';
import { Queue } from 'bullmq';
import {
  QUEUE_NAMES,
  STARTER_WISH_TEMPLATES,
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
import type { PaginatedResponse, ScheduledMessageDTO } from '@birthdaywisher/shared-types';
import { getRedisClient, getRedisStatus } from '../config/redis.js';
import { logger } from '../config/logger.js';
import { ContactModel } from '../models/Contact.model.js';
import { MessageLogModel } from '../models/MessageLog.model.js';
import { ScheduledMessageModel } from '../models/ScheduledMessage.model.js';
import { UserModel } from '../models/User.model.js';
import { WhatsAppAccountModel } from '../models/WhatsAppAccount.model.js';
import { WishTemplateModel } from '../models/WishTemplate.model.js';
import { AppError } from '../utils/errors.js';

let birthdayQueue: Queue | null = null;

function getBirthdayQueue(): Queue | null {
  if (getRedisStatus() !== 'connected') {
    return null;
  }
  if (!birthdayQueue) {
    birthdayQueue = new Queue(QUEUE_NAMES.BIRTHDAY_MESSAGES, {
      connection: getRedisClient(),
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 500,
        removeOnFail: 1000,
      },
    });
  }
  return birthdayQueue;
}

async function enqueueBirthdayMessage(scheduledMessageId: string, idempotencyKey: string) {
  const queue = getBirthdayQueue();
  if (!queue) {
    logger.debug({ scheduledMessageId }, 'Redis unavailable; job remains queued in MongoDB');
    return false;
  }
  await queue.add(
    'send-birthday-message',
    { scheduledMessageId, idempotencyKey },
    { jobId: idempotencyKey }
  );
  return true;
}

export async function reconcileUserBirthdays(
  userId: string,
  referenceNow: Date = new Date()
): Promise<{ createdCount: number; skippedExistingCount: number }> {
  const user = await UserModel.findById(userId);
  if (!user || user.status !== 'active') {
    throw new AppError(404, 'USER_NOT_FOUND', 'Active user not found');
  }

  if (user.globalAutomationPaused) {
    return { createdCount: 0, skippedExistingCount: 0 };
  }

  const localNow = toZonedDayjs(referenceNow, user.timezone);
  const birthdayYear = localNow.year();
  const localDateStr = localNow.format('YYYY-MM-DD');

  const contacts = await ContactModel.find({
    userId: user._id,
    deletedAt: null,
    enabled: true,
  });

  const templates = await WishTemplateModel.find({ userId: user._id, deletedAt: null });
  const defaultTemplate = templates.find((t) => t.isDefault) ?? templates[0];
  const fallbackContent = defaultTemplate?.content ?? STARTER_WISH_TEMPLATES[0].content;
  const templateById = new Map(templates.map((t) => [t._id.toString(), t.content]));

  const connectedAccounts = await WhatsAppAccountModel.find({
    userId: user._id,
    isConnected: true,
  }).lean();
  const accountById = new Map(connectedAccounts.map((a) => [a._id.toString(), a]));
  const defaultBusinessAccount = connectedAccounts.find((a) => a.accountType === 'business');

  let createdCount = 0;
  let skippedExistingCount = 0;

  for (const contact of contacts) {
    const isToday = isBirthdayOnDate(
      contact.birthdayMonth,
      contact.birthdayDay,
      referenceNow,
      user.timezone,
      user.leapYearFallback
    );
    if (!isToday) continue;

    const idempotencyKey = buildBirthdayIdempotencyKey(
      user._id.toString(),
      contact._id.toString(),
      birthdayYear
    );

    const existing = await ScheduledMessageModel.findOne({ idempotencyKey });
    if (existing) {
      skippedExistingCount++;
      continue;
    }

    const templateContent =
      (contact.preferredTemplateId && templateById.get(contact.preferredTemplateId)) ||
      fallbackContent;

    const renderedMessage = renderWishTemplate(templateContent, {
      fullName: contact.fullName,
      firstName: contact.firstName,
      birthYear: contact.birthYear,
      targetYear: birthdayYear,
      relationship: contact.relationship,
      senderName: user.name,
    });

    const linkedAccount = contact.whatsappAccountId
      ? accountById.get(contact.whatsappAccountId)
      : defaultBusinessAccount;
    const whatsappAccountType: WhatsAppAccountType =
      linkedAccount?.accountType === 'business' ? 'business' : 'personal';
    let effectiveMode: SendingMode = contact.sendingMode;
    let status: MessageStatus = 'pending';
    let failureReason: string | undefined;
    let prefilledLink: string | undefined;

    if (contact.consentStatus === 'opted_out') {
      status = 'skipped';
      failureReason = 'Contact has opted out of WhatsApp messages';
    } else if (whatsappAccountType === 'personal') {
      // Personal WhatsApp NEVER sends automatically.
      if (effectiveMode === 'automatic') {
        effectiveMode = 'manual_reminder';
      }
      status = effectiveMode === 'manual_approval' ? 'awaiting_approval' : 'pending';
      prefilledLink = buildWhatsAppPrefilledLink(contact.phoneNumber, renderedMessage);
    } else {
      status = effectiveMode === 'automatic' ? 'queued' : 'awaiting_approval';
    }

    const sendTime = contact.customSendTime || user.defaultSendTime || '08:00';
    const [hh = '08', mm = '00'] = sendTime.split(':');
    const scheduledFor = parseZonedDate(localDateStr, user.timezone)
      .hour(Number(hh))
      .minute(Number(mm))
      .second(0)
      .toDate();

    try {
      const created = await ScheduledMessageModel.create({
        userId: user._id,
        contactId: contact._id,
        whatsappAccountId: contact.whatsappAccountId ?? null,
        whatsappAccountType,
        sendingMode: effectiveMode,
        status,
        scheduledFor,
        birthdayYear,
        idempotencyKey,
        renderedMessage,
        prefilledLink,
        failureReason,
      });

      await MessageLogModel.create({
        userId: user._id,
        scheduledMessageId: created._id,
        contactId: contact._id,
        event: status === 'skipped' ? 'skipped' : 'created',
        details: failureReason ?? `Scheduled in ${effectiveMode} mode`,
      });

      if (status === 'queued') {
        await enqueueBirthdayMessage(created._id.toString(), idempotencyKey);
      }
      createdCount++;
    } catch (err: unknown) {
      // Duplicate key error (11000) means another scheduler instance created it first.
      if ((err as { code?: number })?.code === 11000) {
        skippedExistingCount++;
        continue;
      }
      throw err;
    }
  }

  return { createdCount, skippedExistingCount };
}

export async function listScheduledMessages(
  userId: string,
  query: { page: number; limit: number; status?: MessageStatus }
): Promise<PaginatedResponse<ScheduledMessageDTO & { contactName?: string; contactPhone?: string }>> {
  const filter: Record<string, unknown> = {
    userId: new mongoose.Types.ObjectId(userId),
  };
  if (query.status) {
    filter.status = query.status;
  }

  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    ScheduledMessageModel.find(filter)
      .sort({ scheduledFor: -1, createdAt: -1 })
      .skip(skip)
      .limit(query.limit),
    ScheduledMessageModel.countDocuments(filter),
  ]);

  const contactIds = docs.map((d) => d.contactId);
  const contacts = await ContactModel.find({ _id: { $in: contactIds }, userId })
    .select('fullName phoneNumber')
    .lean();
  const contactMap = new Map(contacts.map((c) => [c._id.toString(), c]));

  return {
    items: docs.map((d) => {
      const c = contactMap.get(d.contactId.toString());
      return {
        ...d.toDTO(),
        contactName: c?.fullName,
        contactPhone: c?.phoneNumber,
      };
    }),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getScheduledMessageDetails(userId: string, messageId: string) {
  if (!mongoose.isValidObjectId(messageId)) {
    throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Scheduled message not found');
  }
  const msg = await ScheduledMessageModel.findOne({ _id: messageId, userId });
  if (!msg) {
    throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Scheduled message not found');
  }
  const logs = await MessageLogModel.find({ scheduledMessageId: msg._id, userId })
    .sort({ createdAt: 1 })
    .lean();

  return {
    message: msg.toDTO(),
    logs: logs.map((l) => ({
      id: l._id.toString(),
      event: l.event,
      details: l.details,
      createdAt: l.createdAt.toISOString(),
    })),
  };
}

export async function approveScheduledMessage(
  userId: string,
  messageId: string
): Promise<ScheduledMessageDTO> {
  if (!mongoose.isValidObjectId(messageId)) {
    throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Scheduled message not found');
  }
  const msg = await ScheduledMessageModel.findOne({ _id: messageId, userId });
  if (!msg) {
    throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Scheduled message not found');
  }
  if (msg.status !== 'awaiting_approval' && msg.status !== 'pending') {
    throw new AppError(400, 'INVALID_STATUS', `Cannot approve message in status ${msg.status}`);
  }

  msg.approvedAt = new Date();
  if (msg.whatsappAccountType === 'personal') {
    // Personal WhatsApp moves to pending (ready for user to open wa.me and tap Send)
    msg.status = 'pending';
  } else {
    msg.status = 'queued';
    await enqueueBirthdayMessage(msg._id.toString(), msg.idempotencyKey);
  }
  await msg.save();

  await MessageLogModel.create({
    userId,
    scheduledMessageId: msg._id,
    contactId: msg.contactId,
    event: 'approved',
    details:
      msg.whatsappAccountType === 'personal'
        ? 'Approved for manual Personal WhatsApp send'
        : 'Approved and queued for WhatsApp Business delivery',
  });

  return msg.toDTO();
}

export async function cancelScheduledMessage(
  userId: string,
  messageId: string
): Promise<ScheduledMessageDTO> {
  if (!mongoose.isValidObjectId(messageId)) {
    throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Scheduled message not found');
  }
  const msg = await ScheduledMessageModel.findOne({ _id: messageId, userId });
  if (!msg) {
    throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Scheduled message not found');
  }
  if (!['pending', 'awaiting_approval', 'queued'].includes(msg.status)) {
    throw new AppError(400, 'INVALID_STATUS', `Cannot cancel message in status ${msg.status}`);
  }

  msg.status = 'cancelled';
  await msg.save();

  await MessageLogModel.create({
    userId,
    scheduledMessageId: msg._id,
    contactId: msg.contactId,
    event: 'cancelled',
    details: 'Cancelled by user',
  });

  return msg.toDTO();
}

export async function retryScheduledMessage(
  userId: string,
  messageId: string
): Promise<ScheduledMessageDTO> {
  if (!mongoose.isValidObjectId(messageId)) {
    throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Scheduled message not found');
  }
  const msg = await ScheduledMessageModel.findOne({ _id: messageId, userId });
  if (!msg) {
    throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Scheduled message not found');
  }
  if (msg.status !== 'failed') {
    throw new AppError(400, 'INVALID_STATUS', 'Only failed messages can be retried');
  }
  // Never blindly retry if provider may have already accepted the request.
  if (msg.providerMessageId) {
    throw new AppError(
      409,
      'ALREADY_ACCEPTED_BY_PROVIDER',
      'Cannot retry because provider already returned a message ID; reconcile status instead'
    );
  }

  msg.status = msg.whatsappAccountType === 'personal' ? 'pending' : 'queued';
  msg.failureReason = undefined;
  await msg.save();

  if (msg.status === 'queued') {
    await enqueueBirthdayMessage(msg._id.toString(), msg.idempotencyKey);
  }

  await MessageLogModel.create({
    userId,
    scheduledMessageId: msg._id,
    contactId: msg.contactId,
    event: 'queued',
    details: 'Retried by user',
  });

  return msg.toDTO();
}

export async function markPersonalMessageOpened(
  userId: string,
  messageId: string
): Promise<ScheduledMessageDTO> {
  if (!mongoose.isValidObjectId(messageId)) {
    throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Scheduled message not found');
  }
  const msg = await ScheduledMessageModel.findOne({ _id: messageId, userId });
  if (!msg) {
    throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Scheduled message not found');
  }

  await MessageLogModel.create({
    userId,
    scheduledMessageId: msg._id,
    contactId: msg.contactId,
    event: 'manual_opened',
    details: 'User opened prefilled WhatsApp chat link (awaiting user Send confirmation)',
  });

  return msg.toDTO();
}

export async function markPersonalMessageSent(
  userId: string,
  messageId: string
): Promise<ScheduledMessageDTO> {
  if (!mongoose.isValidObjectId(messageId)) {
    throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Scheduled message not found');
  }
  const msg = await ScheduledMessageModel.findOne({ _id: messageId, userId });
  if (!msg) {
    throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Scheduled message not found');
  }
  if (msg.whatsappAccountType !== 'personal') {
    throw new AppError(400, 'NOT_PERSONAL_MESSAGE', 'Only Personal WhatsApp messages can be manually marked sent');
  }
  if (msg.status !== 'pending' && msg.status !== 'awaiting_approval') {
    throw new AppError(400, 'INVALID_STATUS', `Cannot mark message in status ${msg.status} as sent`);
  }

  msg.status = 'sent';
  msg.sentAt = new Date();
  await msg.save();

  await MessageLogModel.create({
    userId,
    scheduledMessageId: msg._id,
    contactId: msg.contactId,
    event: 'sent',
    details: 'User confirmed manual send in Personal WhatsApp',
  });

  return msg.toDTO();
}
