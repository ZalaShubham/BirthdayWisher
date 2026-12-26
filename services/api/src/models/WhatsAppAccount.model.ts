import mongoose, { Schema, type Document } from 'mongoose';
import { WHATSAPP_ACCOUNT_TYPES, type WhatsAppAccountType } from '@birthdaywisher/constants';
import type { WhatsAppAccountDTO } from '@birthdaywisher/shared-types';

export interface IWhatsAppAccount extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  accountType: WhatsAppAccountType;
  displayName: string;
  phoneNumber?: string;
  phoneNumberId?: string;
  wabaId?: string;
  accessTokenEncrypted?: string;
  isConnected: boolean;
  lastVerifiedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  toDTO(): WhatsAppAccountDTO;
}

const whatsappAccountSchema = new Schema<IWhatsAppAccount>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    accountType: { type: String, enum: WHATSAPP_ACCOUNT_TYPES, required: true },
    displayName: { type: String, required: true, trim: true, maxlength: 100 },
    phoneNumber: { type: String, trim: true, maxlength: 20 },
    phoneNumberId: { type: String, trim: true, maxlength: 80 },
    wabaId: { type: String, trim: true, maxlength: 80 },
    accessTokenEncrypted: { type: String, select: false },
    isConnected: { type: Boolean, default: true },
    lastVerifiedAt: { type: Date },
  },
  { timestamps: true }
);

whatsappAccountSchema.index({ userId: 1, accountType: 1, isConnected: 1 });

whatsappAccountSchema.methods.toDTO = function toDTO(): WhatsAppAccountDTO {
  return {
    id: this._id.toString(),
    userId: this.userId.toString(),
    accountType: this.accountType,
    displayName: this.displayName,
    phoneNumber: this.phoneNumber || undefined,
    phoneNumberId: this.phoneNumberId || undefined,
    wabaId: this.wabaId || undefined,
    isConnected: this.isConnected,
    createdAt: this.createdAt.toISOString(),
    updatedAt: this.updatedAt.toISOString(),
  };
};

export const WhatsAppAccountModel = mongoose.model<IWhatsAppAccount>(
  'WhatsAppAccount',
  whatsappAccountSchema
);
