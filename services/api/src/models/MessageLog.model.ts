import mongoose, { Schema, type Document } from 'mongoose';

export type MessageLogEvent =
  | 'created'
  | 'approved'
  | 'queued'
  | 'submitted'
  | 'sent'
  | 'delivered'
  | 'read'
  | 'failed'
  | 'cancelled'
  | 'skipped'
  | 'manual_opened';

export interface IMessageLog extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  scheduledMessageId: mongoose.Types.ObjectId;
  contactId: mongoose.Types.ObjectId;
  event: MessageLogEvent;
  details?: string;
  createdAt: Date;
  updatedAt: Date;
}

const messageLogSchema = new Schema<IMessageLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    scheduledMessageId: {
      type: Schema.Types.ObjectId,
      ref: 'ScheduledMessage',
      required: true,
      index: true,
    },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact', required: true },
    event: {
      type: String,
      enum: [
        'created',
        'approved',
        'queued',
        'submitted',
        'sent',
        'delivered',
        'read',
        'failed',
        'cancelled',
        'skipped',
        'manual_opened',
      ],
      required: true,
    },
    details: { type: String, maxlength: 1000 },
  },
  { timestamps: true }
);

messageLogSchema.index({ userId: 1, scheduledMessageId: 1, createdAt: 1 });

export const MessageLogModel = mongoose.model<IMessageLog>('MessageLog', messageLogSchema);
