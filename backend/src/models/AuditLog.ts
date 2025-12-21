import mongoose, { Schema, Document, Types } from 'mongoose';
import { AuditAction } from '../types';

export interface IAuditLog extends Document {
  _id: Types.ObjectId;
  adminId: Types.ObjectId;
  targetUserId?: Types.ObjectId;
  action: AuditAction;
  details: Record<string, unknown>;
  reason: string;
  chatRoomId?: Types.ObjectId;
  messageId?: Types.ObjectId;
  timestamp: Date;
  ipAddress?: string;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    adminId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    targetUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    action: {
      type: String,
      enum: [
        'message_deleted',
        'message_forwarded',
        'message_pinned',
        'message_unpinned',
        'user_muted',
        'user_banned',
        'user_timed_out',
        'user_unbanned',
        'chat_monitored',
        'monitoring_stopped',
        'mentorship_started',
        'mentorship_ended',
        'permission_changed',
        'room_locked',
        'room_unlocked',
        'room_deleted',
        'create_room',
        'participant_added',
        'participant_removed',
        'display_override_used',
        'post_deleted',
        'post_comments_disabled',
        'post_comments_enabled',
      ],
      required: true,
    },
    details: {
      type: Schema.Types.Mixed,
      default: {},
    },
    reason: {
      type: String,
      required: true,
    },
    chatRoomId: {
      type: Schema.Types.ObjectId,
      ref: 'ChatRoom',
    },
    messageId: {
      type: Schema.Types.ObjectId,
      ref: 'Message',
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
    ipAddress: {
      type: String,
    },
  },
  {
    timestamps: false,
  }
);

// Indexes for efficient querying
auditLogSchema.index({ adminId: 1, timestamp: -1 });
auditLogSchema.index({ targetUserId: 1, timestamp: -1 });
auditLogSchema.index({ action: 1, timestamp: -1 });
auditLogSchema.index({ timestamp: -1 });

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', auditLogSchema);

