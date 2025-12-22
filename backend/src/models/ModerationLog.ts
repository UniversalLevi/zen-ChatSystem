import mongoose, { Schema, Document, Types } from 'mongoose';

export type ModerationAction =
  | 'delete_post'
  | 'delete_comment'
  | 'timeout'
  | 'softban'
  | 'remove'
  | 'pin_post'
  | 'unpin_post';

export interface IModerationLog extends Document {
  _id: Types.ObjectId;
  communityId: Types.ObjectId;
  targetUserId: Types.ObjectId;
  moderatorId: Types.ObjectId;
  action: ModerationAction;
  reason?: string;
  expiresAt?: Date;
  createdAt: Date;
}

const moderationLogSchema = new Schema<IModerationLog>(
  {
    communityId: {
      type: Schema.Types.ObjectId,
      ref: 'Community',
      required: true,
      index: true,
    },
    targetUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    moderatorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    action: {
      type: String,
      enum: ['delete_post', 'delete_comment', 'timeout', 'softban', 'remove', 'pin_post', 'unpin_post'],
      required: true,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    expiresAt: {
      type: Date,
      default: null,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
moderationLogSchema.index({ communityId: 1, createdAt: -1 });
moderationLogSchema.index({ targetUserId: 1, createdAt: -1 });
moderationLogSchema.index({ moderatorId: 1, createdAt: -1 });
moderationLogSchema.index({ expiresAt: 1 });

export const ModerationLog = mongoose.model<IModerationLog>('ModerationLog', moderationLogSchema);

