import mongoose from 'mongoose';
import type { WhatsAppAccountDTO } from '@birthdaywisher/shared-types';
import { env } from '../config/env.js';
import { ContactModel } from '../models/Contact.model.js';
import { MessageLogModel } from '../models/MessageLog.model.js';
import { ScheduledMessageModel } from '../models/ScheduledMessage.model.js';
import { WhatsAppAccountModel } from '../models/WhatsAppAccount.model.js';
import {
  WhatsAppTemplateMappingModel,
  type MetaTemplateStatus,
} from '../models/WhatsAppTemplateMapping.model.js';
import { decryptSecret, encryptSecret } from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';

export async function listWhatsAppAccounts(userId: string): Promise<WhatsAppAccountDTO[]> {
  const docs = await WhatsAppAccountModel.find({ userId }).sort({ createdAt: -1 });
  return docs.map((d) => d.toDTO());
}

export async function connectWhatsAppAccount(
  userId: string,
  input: {
    accountType: 'personal' | 'business';
    displayName: string;
    phoneNumber?: string;
    phoneNumberId?: string;
    wabaId?: string;
    accessToken?: string;
  }
): Promise<WhatsAppAccountDTO> {
  if (input.accountType === 'business') {
    const phoneNumberId = input.phoneNumberId || env.META_PHONE_NUMBER_ID;
    const wabaId = input.wabaId || env.META_WABA_ID;
    const rawToken = input.accessToken || env.META_ACCESS_TOKEN;

    if (!phoneNumberId || !wabaId || !rawToken) {
      throw new AppError(
        400,
        'META_CREDENTIALS_MISSING',
        'WhatsApp Business requires phoneNumberId, wabaId, and accessToken (or configured META_* env vars)'
      );
    }

    const doc = await WhatsAppAccountModel.create({
      userId,
      accountType: 'business',
      displayName: input.displayName,
      phoneNumber: input.phoneNumber,
      phoneNumberId,
      wabaId,
      accessTokenEncrypted: encryptSecret(rawToken),
      isConnected: true,
      lastVerifiedAt: new Date(),
    });
    return doc.toDTO();
  }

  const doc = await WhatsAppAccountModel.create({
    userId,
    accountType: 'personal',
    displayName: input.displayName,
    phoneNumber: input.phoneNumber,
    isConnected: true,
    lastVerifiedAt: new Date(),
  });
  return doc.toDTO();
}

export async function disconnectWhatsAppAccount(
  userId: string,
  accountId: string
): Promise<WhatsAppAccountDTO> {
  if (!mongoose.isValidObjectId(accountId)) {
    throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'WhatsApp account not found');
  }
  const doc = await WhatsAppAccountModel.findOneAndUpdate(
    { _id: accountId, userId },
    { $set: { isConnected: false, accessTokenEncrypted: undefined } },
    { new: true }
  );
  if (!doc) {
    throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'WhatsApp account not found');
  }
  return doc.toDTO();
}

export interface MetaTemplateSummary {
  name: string;
  language: string;
  status: MetaTemplateStatus;
  category?: string;
}

export async function fetchMetaApprovedTemplates(
  userId: string,
  accountId: string
): Promise<MetaTemplateSummary[]> {
  if (!mongoose.isValidObjectId(accountId)) {
    throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'WhatsApp account not found');
  }
  const account = await WhatsAppAccountModel.findOne({
    _id: accountId,
    userId,
    accountType: 'business',
    isConnected: true,
  }).select('+accessTokenEncrypted');

  if (!account || !account.wabaId || !account.accessTokenEncrypted) {
    throw new AppError(
      400,
      'BUSINESS_ACCOUNT_NOT_READY',
      'Connected WhatsApp Business account with WABA ID and access token is required'
    );
  }

  const accessToken = decryptSecret(account.accessTokenEncrypted);
  const url = `https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${account.wabaId}/message_templates?limit=100`;

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    throw new AppError(
      502,
      'META_API_ERROR',
      `Meta Graph API returned status ${response.status} while fetching templates`
    );
  }

  const json = (await response.json()) as {
    data?: Array<{ name: string; language: string; status: string; category?: string }>;
  };

  return (json.data ?? []).map((t) => ({
    name: t.name,
    language: t.language,
    status: (['APPROVED', 'PENDING', 'REJECTED'].includes(t.status)
      ? t.status
      : 'UNKNOWN') as MetaTemplateStatus,
    category: t.category,
  }));
}

export async function listTemplateMappings(userId: string) {
  const docs = await WhatsAppTemplateMappingModel.find({ userId }).sort({ createdAt: -1 }).lean();
  return docs.map((d) => ({
    id: d._id.toString(),
    whatsappAccountId: d.whatsappAccountId.toString(),
    localTemplateId: d.localTemplateId?.toString() ?? null,
    metaTemplateName: d.metaTemplateName,
    metaTemplateLanguage: d.metaTemplateLanguage,
    metaTemplateStatus: d.metaTemplateStatus,
    variableOrder: d.variableOrder,
  }));
}

export async function createTemplateMapping(
  userId: string,
  input: {
    whatsappAccountId: string;
    localTemplateId?: string;
    metaTemplateName: string;
    metaTemplateLanguage?: string;
    metaTemplateStatus?: MetaTemplateStatus;
    variableOrder?: string[];
  }
) {
  if (!mongoose.isValidObjectId(input.whatsappAccountId)) {
    throw new AppError(400, 'INVALID_ACCOUNT', 'Invalid WhatsApp account ID');
  }
  const account = await WhatsAppAccountModel.findOne({
    _id: input.whatsappAccountId,
    userId,
    accountType: 'business',
  });
  if (!account) {
    throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'WhatsApp Business account not found');
  }

  const doc = await WhatsAppTemplateMappingModel.create({
    userId,
    whatsappAccountId: account._id,
    localTemplateId: input.localTemplateId || null,
    metaTemplateName: input.metaTemplateName,
    metaTemplateLanguage: input.metaTemplateLanguage || 'en_US',
    metaTemplateStatus: input.metaTemplateStatus || 'UNKNOWN',
    variableOrder: input.variableOrder ?? ['firstName'],
  });

  return {
    id: doc._id.toString(),
    whatsappAccountId: doc.whatsappAccountId.toString(),
    localTemplateId: doc.localTemplateId?.toString() ?? null,
    metaTemplateName: doc.metaTemplateName,
    metaTemplateLanguage: doc.metaTemplateLanguage,
    metaTemplateStatus: doc.metaTemplateStatus,
    variableOrder: doc.variableOrder,
  };
}

/**
 * Dispatches a WhatsApp Business template message via Meta Cloud API.
 * Strictly enforces opt-in consent, connected business account, and APPROVED template status.
 * Marks status as 'submitted' (API acceptance), never 'delivered'.
 */
export async function sendBusinessTemplateMessage(
  userId: string,
  scheduledMessageId: string
): Promise<{ providerMessageId: string }> {
  const msg = await ScheduledMessageModel.findOne({ _id: scheduledMessageId, userId });
  if (!msg) {
    throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Scheduled message not found');
  }
  if (msg.whatsappAccountType !== 'business') {
    throw new AppError(400, 'PERSONAL_ACCOUNT_NOT_AUTO', 'Personal WhatsApp cannot send via API');
  }
  if (msg.providerMessageId) {
    throw new AppError(409, 'ALREADY_SUBMITTED', 'Message already submitted to provider');
  }

  const contact = await ContactModel.findOne({ _id: msg.contactId, userId, deletedAt: null });
  if (!contact || contact.consentStatus !== 'opted_in') {
    throw new AppError(403, 'CONSENT_REQUIRED', 'Contact has not opted in to WhatsApp messages');
  }

  const account = await WhatsAppAccountModel.findOne({
    userId,
    accountType: 'business',
    isConnected: true,
  }).select('+accessTokenEncrypted');
  if (!account || !account.phoneNumberId || !account.accessTokenEncrypted) {
    throw new AppError(400, 'BUSINESS_ACCOUNT_NOT_READY', 'No connected WhatsApp Business account');
  }

  const mapping = await WhatsAppTemplateMappingModel.findOne({
    userId,
    whatsappAccountId: account._id,
    metaTemplateStatus: 'APPROVED',
  });
  if (!mapping) {
    throw new AppError(
      403,
      'APPROVED_TEMPLATE_REQUIRED',
      'No APPROVED Meta WhatsApp template mapping found; unapproved templates are never sent'
    );
  }

  const accessToken = decryptSecret(account.accessTokenEncrypted);
  const url = `https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${account.phoneNumberId}/messages`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: contact.phoneNumber.replace(/[^\d]/g, ''),
      type: 'template',
      template: {
        name: mapping.metaTemplateName,
        language: { code: mapping.metaTemplateLanguage },
        components: [
          {
            type: 'body',
            parameters: [{ type: 'text', text: contact.firstName }],
          },
        ],
      },
    }),
  });

  if (!response.ok) {
    msg.status = 'failed';
    msg.failureReason = `Meta Cloud API error (${response.status})`;
    await msg.save();
    await MessageLogModel.create({
      userId,
      scheduledMessageId: msg._id,
      contactId: contact._id,
      event: 'failed',
      details: msg.failureReason,
    });
    throw new AppError(502, 'META_SEND_FAILED', msg.failureReason);
  }

  const json = (await response.json()) as { messages?: Array<{ id: string }> };
  const providerMessageId = json.messages?.[0]?.id;
  if (!providerMessageId) {
    throw new AppError(502, 'META_SEND_FAILED', 'Meta API did not return a message ID');
  }

  // API acceptance is 'submitted', NOT 'delivered' (delivery comes from verified webhooks).
  msg.status = 'submitted';
  msg.providerMessageId = providerMessageId;
  msg.submittedAt = new Date();
  await msg.save();

  await MessageLogModel.create({
    userId,
    scheduledMessageId: msg._id,
    contactId: contact._id,
    event: 'submitted',
    details: `Accepted by Meta Cloud API (providerMessageId: ${providerMessageId})`,
  });

  return { providerMessageId };
}
