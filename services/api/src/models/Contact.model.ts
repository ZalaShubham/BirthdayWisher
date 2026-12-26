import mongoose, { Schema, type Document } from 'mongoose';
import {
  CONSENT_STATUSES,
  SENDING_MODES,
  type ConsentStatus,
  type SendingMode,
} from '@birthdaywisher/constants';
import type { ContactDTO } from '@birthdaywisher/shared-types';

export interface IContact extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  fullName: string;
  firstName: string;
  phoneNumber: string;
  email?: string;
  birthdayDay: number;
  birthdayMonth: number;
  birthYear?: number | null;
  relationship?: string;
  notes?: string;
  consentStatus: ConsentStatus;
  consentSource?: string;
  consentTimestamp?: Date;
  preferredTemplateId?: string | null;
  sendingMode: SendingMode;
  whatsappAccountId?: string | null;
  customSendTime?: string | null;
  enabled: boolean;
  deletedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
  toDTO(): ContactDTO;
}

const contactSchema = new Schema<IContact>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    firstName: { type: String, required: true, trim: true, maxlength: 60 },
    phoneNumber: { type: String, required: true, trim: true, maxlength: 20 },
    email: { type: String, trim: true, lowercase: true, maxlength: 160 },
    birthdayDay: { type: Number, required: true, min: 1, max: 31 },
    birthdayMonth: { type: Number, required: true, min: 1, max: 12 },
    birthYear: { type: Number, min: 1900, max: 2100, default: null },
    relationship: { type: String, trim: true, maxlength: 60 },
    notes: { type: String, trim: true, maxlength: 1000 },
    consentStatus: { type: String, enum: CONSENT_STATUSES, default: 'unknown' },
    consentSource: { type: String, trim: true, maxlength: 120 },
    consentTimestamp: { type: Date },
    preferredTemplateId: { type: String, default: null },
    sendingMode: { type: String, enum: SENDING_MODES, default: 'manual_reminder' },
    whatsappAccountId: { type: String, default: null },
    customSendTime: { type: String, default: null },
    enabled: { type: Boolean, default: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

contactSchema.index({ userId: 1, deletedAt: 1, birthdayMonth: 1, birthdayDay: 1 });
contactSchema.index({ userId: 1, phoneNumber: 1, deletedAt: 1 });
contactSchema.index({ userId: 1, deletedAt: 1, fullName: 1 });

contactSchema.methods.toDTO = function toDTO(): ContactDTO {
  return {
    id: this._id.toString(),
    userId: this.userId.toString(),
    fullName: this.fullName,
    firstName: this.firstName,
    phoneNumber: this.phoneNumber,
    email: this.email || undefined,
    birthdayDay: this.birthdayDay,
    birthdayMonth: this.birthdayMonth,
    birthYear: this.birthYear ?? undefined,
    relationship: this.relationship || undefined,
    notes: this.notes || undefined,
    consentStatus: this.consentStatus,
    consentSource: this.consentSource || undefined,
    consentTimestamp: this.consentTimestamp?.toISOString(),
    preferredTemplateId: this.preferredTemplateId ?? undefined,
    sendingMode: this.sendingMode,
    whatsappAccountId: this.whatsappAccountId ?? undefined,
    customSendTime: this.customSendTime ?? undefined,
    enabled: this.enabled,
    deletedAt: this.deletedAt ? this.deletedAt.toISOString() : null,
    createdAt: this.createdAt.toISOString(),
    updatedAt: this.updatedAt.toISOString(),
  };
};

export const ContactModel = mongoose.model<IContact>('Contact', contactSchema);
