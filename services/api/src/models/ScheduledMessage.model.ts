import mongoose, { Schema, type Document } from 'mongoose';
import {
  MESSAGE_STATUSES,
  SENDING_MODES,
  WHATSAPP_ACCOUNT_TYPES,
  type MessageStatus,
  type SendingMode,
  type WhatsAppAccountType,
} from '@birthdaywisher/constants';
import type { ScheduledMessageDTO } from '@birthdaywisher/shared-types';

export interface IScheduledMessage extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  contactId: mongoose.Types.ObjectId;
  whatsappAccountId?: mongoose.Types.ObjectId | null;
  whatsappAccountType: WhatsAppAccountType;
  sendingMode: SendingMode;
  status: MessageStatus;
  scheduledFor: Date;
  birthdayYear: number;
  idempotencyKey: string;
  renderedMessage: string;
  prefilledLink?: string;
  providerMessageId?: string;
  failureReason?: string;
  approvedAt?: Date;
  submittedAt?: Date;
  sentAt?: Date;
  deliveredAt?: Date;
  readAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  toDTO(): ScheduledMessageDTO;
}

const scheduledMessageSchema = new Schema<IScheduledMessage>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact', required: true, index: true },
    whatsappAccountId: { type: Schema.Types.ObjectId, ref: 'WhatsAppAccount', default: null },
    whatsappAccountType: { type: String, enum: WHATSAPP_ACCOUNT_TYPES, required: true },
    sendingMode: { type: String, enum: SENDING_MODES, required: true },
    status: { type: String, enum: MESSAGE_STATUSES, required: true, index: true },
    scheduledFor: { type: Date, required: true },
    birthdayYear: { type: Number, required: true },
    idempotencyKey: { type: String, required: true, unique: true },
    renderedMessage: { type: String, required: true, maxlength: 4000 },
    prefilledLink: { type: String, maxlength: 4500 },
    providerMessageId: { type: String, sparse: true, index: true },
    failureReason: { type: String, maxlength: 1000 },
    approvedAt: { type: Date },
    submittedAt: { type: Date },
    sentAt: { type: Date },
    deliveredAt: { type: Date },
    readAt: { type: Date },
  },
  { timestamps: true }
);

scheduledMessageSchema.index({ userId: 1, status: 1, scheduledFor: -1 });
scheduledMessageSchema.index({ userId: 1, contactId: 1, birthdayYear: 1 });

scheduledMessageSchema.methods.toDTO = function toDTO(): ScheduledMessageDTO {
  return {
    id: this._id.toString(),
    userId: this.userId.toString(),
    contactId: this.contactId.toString(),
    whatsappAccountType: this.whatsappAccountType,
    sendingMode: this.sendingMode,
    status: this.status,
    scheduledFor: this.scheduledFor.toISOString(),
    birthdayYear: this.birthdayYear,
    idempotencyKey: this.idempotencyKey,
    renderedMessage: this.renderedMessage,
    prefilledLink: this.prefilledLink || undefined,
    providerMessageId: this.providerMessageId || undefined,
    failureReason: this.failureReason || undefined,
    createdAt: this.createdAt.toISOString(),
    updatedAt: this.updatedAt.toISOString(),
  };
};

export const ScheduledMessageModel = mongoose.model<IScheduledMessage>(
  'ScheduledMessage',
  scheduledMessageSchema
);
