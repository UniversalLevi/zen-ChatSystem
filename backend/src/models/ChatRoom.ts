import mongoose, { Schema, Document, Types } from 'mongoose';
import { ChatType, MonitoringMeta } from '../types';

export interface IChatRoom extends Document {
  _id: Types.ObjectId;
  type: ChatType;
  roomKey: string;
  name?: string;
  description?: string;
  isPublic: boolean;
  participants: Types.ObjectId[];
  mentorshipSessionId?: Types.ObjectId;
  groupOwner?: Types.ObjectId; // For group chats - the admin who created the group
  groupAdmins?: Types.ObjectId[]; // For group chats - admins who can manage the group
  isLocked: boolean;
  lockReason?: string;
  lockedAt?: Date;
  lockedBy?: Types.ObjectId;
  isMonitored: boolean;
  monitoringAdmins: Types.ObjectId[];
  monitoringMeta?: MonitoringMeta;
  createdAt: Date;
  lastMessageAt: Date;
}

const chatRoomSchema = new Schema<IChatRoom>(
  {
    type: {
      type: String,
      enum: ['public', 'user_dm', 'admin_dm', 'mentorship', 'admin_internal', 'group'],
      required: true,
    },
    roomKey: {
      type: String,
      required: true,
      unique: true,
    },
    name: {
      type: String,
    },
    description: {
      type: String,
    },
    isPublic: {
      type: Boolean,
      default: false,
    },
    participants: [{
      type: Schema.Types.ObjectId,
      ref: 'User',
    }],
    mentorshipSessionId: {
      type: Schema.Types.ObjectId,
      ref: 'MentorshipSession',
    },
    groupOwner: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    groupAdmins: [{
      type: Schema.Types.ObjectId,
      ref: 'User',
    }],
    isLocked: {
      type: Boolean,
      default: false,
    },
    lockReason: {
      type: String,
    },
    lockedAt: {
      type: Date,
    },
    lockedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    isMonitored: {
      type: Boolean,
      default: false,
    },
    monitoringAdmins: [{
      type: Schema.Types.ObjectId,
      ref: 'User',
    }],
    monitoringMeta: {
      enabledBy: { type: Schema.Types.ObjectId, ref: 'User' },
      startedAt: Date,
      silent: { type: Boolean, default: true },
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes (roomKey index already created by unique: true)
chatRoomSchema.index({ type: 1 });
chatRoomSchema.index({ participants: 1 });
chatRoomSchema.index({ isPublic: 1 });
chatRoomSchema.index({ lastMessageAt: -1 });

export const ChatRoom = mongoose.model<IChatRoom>('ChatRoom', chatRoomSchema);

