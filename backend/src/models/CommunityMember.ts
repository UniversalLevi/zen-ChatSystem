import mongoose, { Schema, Document, Types } from 'mongoose';

export type CommunityMemberRole = 'owner' | 'admin' | 'moderator' | 'member';
export type CommunityMemberStatus = 'active' | 'pending' | 'timeout' | 'softbanned';

export interface ICommunityMember extends Document {
  _id: Types.ObjectId;
  communityId: Types.ObjectId;
  userId: Types.ObjectId;
  role: CommunityMemberRole;
  status: CommunityMemberStatus;
  timeoutUntil?: Date;
  joinedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const communityMemberSchema = new Schema<ICommunityMember>(
  {
    communityId: {
      type: Schema.Types.ObjectId,
      ref: 'Community',
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: ['owner', 'admin', 'moderator', 'member'],
      default: 'member',
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'pending', 'timeout', 'softbanned'],
      default: 'active',
      required: true,
      index: true,
    },
    timeoutUntil: {
      type: Date,
      default: null,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
communityMemberSchema.index({ communityId: 1, userId: 1 }, { unique: true });
communityMemberSchema.index({ status: 1 });
communityMemberSchema.index({ userId: 1 });
communityMemberSchema.index({ communityId: 1, role: 1 });
communityMemberSchema.index({ timeoutUntil: 1 });

export const CommunityMember = mongoose.model<ICommunityMember>(
  'CommunityMember',
  communityMemberSchema
);

