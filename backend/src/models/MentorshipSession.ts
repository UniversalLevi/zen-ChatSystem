import mongoose, { Schema, Document, Types } from 'mongoose';
import { MentorshipStatus } from '../types';

export interface IMentorshipSession extends Document {
  _id: Types.ObjectId;
  adminId: Types.ObjectId;
  userId: Types.ObjectId;
  chatRoomId: Types.ObjectId;
  status: MentorshipStatus;
  scheduledStartTime: Date;
  actualStartTime?: Date;
  endTime?: Date;
  adminNotes: string;
  messageCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const mentorshipSessionSchema = new Schema<IMentorshipSession>(
  {
    adminId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    chatRoomId: {
      type: Schema.Types.ObjectId,
      ref: 'ChatRoom',
      required: true,
    },
    status: {
      type: String,
      enum: ['scheduled', 'active', 'paused', 'ended'],
      default: 'scheduled',
    },
    scheduledStartTime: {
      type: Date,
      required: true,
    },
    actualStartTime: {
      type: Date,
    },
    endTime: {
      type: Date,
    },
    adminNotes: {
      type: String,
      default: '',
    },
    messageCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
mentorshipSessionSchema.index({ adminId: 1, status: 1 });
mentorshipSessionSchema.index({ userId: 1, status: 1 });
mentorshipSessionSchema.index({ chatRoomId: 1 });
mentorshipSessionSchema.index({ scheduledStartTime: 1 });

export const MentorshipSession = mongoose.model<IMentorshipSession>('MentorshipSession', mentorshipSessionSchema);

