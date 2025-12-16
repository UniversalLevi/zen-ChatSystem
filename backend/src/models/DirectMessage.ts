import mongoose, { Schema, Document, Types } from 'mongoose';
import { Attachment } from '../types';

export interface IDirectMessage extends Document {
  _id: Types.ObjectId;
  conversationId: Types.ObjectId;
  senderId: Types.ObjectId;
  content: string;
  attachments?: Attachment[];
  replyTo?: Types.ObjectId;
  readAt?: Date;
  editedAt?: Date;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const directMessageSchema = new Schema<IDirectMessage>(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
    },
    senderId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    content: {
      type: String,
      required: true,
      maxlength: 2000,
    },
    attachments: [
      {
        uploadId: { type: Schema.Types.ObjectId, ref: 'Upload' },
        type: { type: String, enum: ['image', 'video', 'voice'], required: true },
        url: { type: String, required: true },
        filename: { type: String, required: true },
        size: { type: Number, required: true },
      },
    ],
    replyTo: {
      type: Schema.Types.ObjectId,
      ref: 'DirectMessage',
    },
    readAt: {
      type: Date,
    },
    editedAt: {
      type: Date,
    },
    deletedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for efficient querying
directMessageSchema.index({ conversationId: 1, createdAt: -1 });
directMessageSchema.index({ senderId: 1, createdAt: -1 });
directMessageSchema.index({ readAt: 1 });

export const DirectMessage = mongoose.model<IDirectMessage>('DirectMessage', directMessageSchema);

