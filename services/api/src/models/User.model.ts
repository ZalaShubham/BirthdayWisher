import mongoose, { Schema, type Document } from 'mongoose';
import {
  DEFAULT_SEND_TIME,
  DEFAULT_TIMEZONE,
  LEAP_YEAR_FALLBACKS,
  USER_ROLES,
  USER_STATUSES,
  type LeapYearFallback,
  type UserRole,
  type UserStatus,
} from '@birthdaywisher/constants';
import type { UserDTO } from '@birthdaywisher/shared-types';

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  status: UserStatus;
  timezone: string;
  defaultSendTime: string;
  leapYearFallback: LeapYearFallback;
  globalAutomationPaused: boolean;
  deletedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
  toDTO(): UserDTO;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: USER_ROLES, default: 'user' },
    status: { type: String, enum: USER_STATUSES, default: 'active', index: true },
    timezone: { type: String, default: DEFAULT_TIMEZONE, trim: true },
    defaultSendTime: { type: String, default: DEFAULT_SEND_TIME },
    leapYearFallback: { type: String, enum: LEAP_YEAR_FALLBACKS, default: 'feb_28' },
    globalAutomationPaused: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

userSchema.methods.toDTO = function toDTO(): UserDTO {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    role: this.role,
    status: this.status,
    timezone: this.timezone,
    defaultSendTime: this.defaultSendTime,
    leapYearFallback: this.leapYearFallback,
    globalAutomationPaused: this.globalAutomationPaused,
    createdAt: this.createdAt.toISOString(),
    updatedAt: this.updatedAt.toISOString(),
  };
};

export const UserModel = mongoose.model<IUser>('User', userSchema);
