import mongoose, { Schema, Document, Types } from 'mongoose';
import { UserRole, UserStatus, BanType, UserPermissions } from '../types';

export interface IUser extends Document {
  _id: Types.ObjectId;
  email: string;
  phone?: string;
  displayName: string;
  passwordHash: string;
  role: UserRole;
  status: UserStatus;
  banType?: BanType;
  statusExpiresAt?: Date;
  statusReason?: string;
  permissions: UserPermissions;
  refreshToken?: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 50,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      enum: ['USER', 'ADMIN'],
      default: 'USER',
    },
    status: {
      type: String,
      enum: ['active', 'muted', 'timed_out', 'banned'],
      default: 'active',
    },
    banType: {
      type: String,
      enum: ['soft', 'hard'],
    },
    statusExpiresAt: {
      type: Date,
    },
    statusReason: {
      type: String,
    },
    permissions: {
      canUserChatUser: {
        type: Boolean,
        default: true,
      },
      chatRestrictedToAdmin: {
        type: Boolean,
        default: false,
      },
      mentorshipEnabled: {
        type: Boolean,
        default: false,
      },
      monitorable: {
        type: Boolean,
        default: true,
      },
    },
    refreshToken: {
      type: String,
    },
  },
  {
    timestamps: true,
  }
);

// Index for searching (email index already created by unique: true)
userSchema.index({ displayName: 'text' });
userSchema.index({ role: 1, status: 1 });

export const User = mongoose.model<IUser>('User', userSchema);

