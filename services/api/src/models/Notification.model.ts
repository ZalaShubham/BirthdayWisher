import mongoose, { Schema, type Document } from 'mongoose';

export type NotificationType =
  | 'birthday_today'
  | 'birthday_upcoming'
  | 'approval_required'
  | 'message_failed'
  | 'account_alert'
  | 'automation_paused';

export interface INotification extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  type: NotificationType;
  title: string;
  body: string;
  readAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: [
        'birthday_today',
        'birthday_upcoming',
        'approval_required',
        'message_failed',
        'account_alert',
        'automation_paused',
      ],
      required: true,
    },
    title: { type: String, required: true, maxlength: 160 },
    body: { type: String, required: true, maxlength: 1000 },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, readAt: 1, createdAt: -1 });

export const NotificationModel = mongoose.model<INotification>('Notification', notificationSchema);

export interface INotificationPreference extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  upcomingReminderDays: number;
  inAppEnabled: boolean;
  pushEnabled: boolean;
  localAndroidEnabled: boolean;
  approvalAlerts: boolean;
  failureAlerts: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const notificationPreferenceSchema = new Schema<INotificationPreference>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    upcomingReminderDays: { type: Number, default: 1, min: 0, max: 30 },
    inAppEnabled: { type: Boolean, default: true },
    pushEnabled: { type: Boolean, default: true },
    localAndroidEnabled: { type: Boolean, default: true },
    approvalAlerts: { type: Boolean, default: true },
    failureAlerts: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const NotificationPreferenceModel = mongoose.model<INotificationPreference>(
  'NotificationPreference',
  notificationPreferenceSchema
);
