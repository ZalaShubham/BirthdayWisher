import mongoose, { Schema, type Document } from 'mongoose';

export type MetaTemplateStatus = 'APPROVED' | 'PENDING' | 'REJECTED' | 'UNKNOWN';

export interface IWhatsAppTemplateMapping extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  whatsappAccountId: mongoose.Types.ObjectId;
  localTemplateId?: mongoose.Types.ObjectId | null;
  metaTemplateName: string;
  metaTemplateLanguage: string;
  metaTemplateStatus: MetaTemplateStatus;
  variableOrder: string[];
  createdAt: Date;
  updatedAt: Date;
}

const whatsappTemplateMappingSchema = new Schema<IWhatsAppTemplateMapping>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    whatsappAccountId: { type: Schema.Types.ObjectId, ref: 'WhatsAppAccount', required: true },
    localTemplateId: { type: Schema.Types.ObjectId, ref: 'WishTemplate', default: null },
    metaTemplateName: { type: String, required: true, trim: true, maxlength: 120 },
    metaTemplateLanguage: { type: String, default: 'en_US', trim: true, maxlength: 20 },
    metaTemplateStatus: {
      type: String,
      enum: ['APPROVED', 'PENDING', 'REJECTED', 'UNKNOWN'],
      default: 'UNKNOWN',
    },
    variableOrder: { type: [String], default: ['firstName'] },
  },
  { timestamps: true }
);

whatsappTemplateMappingSchema.index({ userId: 1, whatsappAccountId: 1 });

export const WhatsAppTemplateMappingModel = mongoose.model<IWhatsAppTemplateMapping>(
  'WhatsAppTemplateMapping',
  whatsappTemplateMappingSchema
);
