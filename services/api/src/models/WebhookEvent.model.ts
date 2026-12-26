import mongoose, { Schema, type Document } from 'mongoose';

export interface IWebhookEvent extends Document {
  _id: mongoose.Types.ObjectId;
  provider: 'meta_whatsapp';
  eventType: string;
  providerMessageId?: string;
  status?: string;
  signatureValid: boolean;
  processedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const webhookEventSchema = new Schema<IWebhookEvent>(
  {
    provider: { type: String, enum: ['meta_whatsapp'], default: 'meta_whatsapp' },
    eventType: { type: String, required: true, maxlength: 80 },
    providerMessageId: { type: String, index: true },
    status: { type: String, maxlength: 40 },
    signatureValid: { type: Boolean, required: true },
    processedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const WebhookEventModel = mongoose.model<IWebhookEvent>('WebhookEvent', webhookEventSchema);
