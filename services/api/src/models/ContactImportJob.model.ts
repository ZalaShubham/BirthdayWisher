import mongoose, { Schema, type Document } from 'mongoose';

export interface IContactImportInvalidRow {
  rowNumber: number;
  reason: string;
}

export interface IContactImportJob extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  source: 'csv' | 'android';
  fileName?: string;
  totalRows: number;
  importedCount: number;
  skippedDuplicateCount: number;
  invalidCount: number;
  invalidRows: IContactImportInvalidRow[];
  status: 'completed' | 'failed';
  createdAt: Date;
  updatedAt: Date;
}

const contactImportJobSchema = new Schema<IContactImportJob>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    source: { type: String, enum: ['csv', 'android'], required: true },
    fileName: { type: String, trim: true, maxlength: 255 },
    totalRows: { type: Number, required: true, min: 0 },
    importedCount: { type: Number, required: true, min: 0 },
    skippedDuplicateCount: { type: Number, required: true, min: 0 },
    invalidCount: { type: Number, required: true, min: 0 },
    invalidRows: {
      type: [
        {
          rowNumber: { type: Number, required: true },
          reason: { type: String, required: true },
        },
      ],
      default: [],
    },
    status: { type: String, enum: ['completed', 'failed'], default: 'completed' },
  },
  { timestamps: true }
);

export const ContactImportJobModel = mongoose.model<IContactImportJob>(
  'ContactImportJob',
  contactImportJobSchema
);
