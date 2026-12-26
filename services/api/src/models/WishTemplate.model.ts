import mongoose, { Schema, type Document } from 'mongoose';
import type { WishTemplateDTO } from '@birthdaywisher/shared-types';

export interface IWishTemplate extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  name: string;
  content: string;
  isDefault: boolean;
  deletedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
  toDTO(): WishTemplateDTO;
}

const wishTemplateSchema = new Schema<IWishTemplate>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    content: { type: String, required: true, trim: true, maxlength: 2000 },
    isDefault: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

wishTemplateSchema.index({ userId: 1, deletedAt: 1, isDefault: -1 });

wishTemplateSchema.methods.toDTO = function toDTO(): WishTemplateDTO {
  return {
    id: this._id.toString(),
    userId: this.userId.toString(),
    name: this.name,
    content: this.content,
    isDefault: this.isDefault,
    createdAt: this.createdAt.toISOString(),
    updatedAt: this.updatedAt.toISOString(),
  };
};

export const WishTemplateModel = mongoose.model<IWishTemplate>(
  'WishTemplate',
  wishTemplateSchema
);
