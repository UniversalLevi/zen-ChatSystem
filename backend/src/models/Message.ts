import mongoose, { Schema, Document, Types } from 'mongoose';
import { ChatType, MessageType, UserRole, ForwardedFrom, MessageVisibility } from '../types';

export interface IMessage extends Document {
  _id: Types.ObjectId;
  senderId: Types.ObjectId | null;
  senderRole: UserRole;
  senderDisplayOverride?: string;
  chatRoomId: Types.ObjectId;
  chatType: ChatType;
  messageType: MessageType;
  content: string;
  replyTo?: Types.ObjectId;
  forwardedFrom?: ForwardedFrom;
  visibility: MessageVisibility;
  createdAt: Date;
  editedAt?: Date;
  deletedAt?: Date;
  deletedBy?: Types.ObjectId;
}

const messageSchema = new Schema<IMessage>(
  {
    senderId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null, // null for system messages
    },
    senderRole: {
      type: String,
      enum: ['USER', 'ADMIN'],
      required: true,
    },
    senderDisplayOverride: {
      type: String,
      trim: true,
    },
    chatRoomId: {
      type: Schema.Types.ObjectId,
      ref: 'ChatRoom',
      required: true,
    },
    chatType: {
      type: String,
      enum: ['public', 'user_dm', 'admin_dm', 'mentorship', 'admin_internal'],
      required: true,
    },
    messageType: {
      type: String,
      enum: ['user', 'system'],
      default: 'user',
    },
    content: {
      type: String,
      required: true,
      maxlength: 2000,
    },
    replyTo: {
      type: Schema.Types.ObjectId,
      ref: 'Message',
    },
    forwardedFrom: {
      originalMessageId: { type: Schema.Types.ObjectId, ref: 'Message' },
      originalSenderId: { type: Schema.Types.ObjectId, ref: 'User' },
      originalSenderName: String,
      originalChatType: String,
      originalTimestamp: Date,
      adminNote: String,
    },
    visibility: {
      userVisible: {
        type: Boolean,
        default: true,
      },
      adminVisible: {
        type: Boolean,
        default: true,
      },
    },
    editedAt: {
      type: Date,
    },
    deletedAt: {
      type: Date,
    },
    deletedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for efficient querying
messageSchema.index({ chatRoomId: 1, createdAt: -1 });
messageSchema.index({ senderId: 1, createdAt: -1 });
messageSchema.index({ chatType: 1 });
messageSchema.index({ content: 'text' });
messageSchema.index({ deletedAt: 1 });

export const Message = mongoose.model<IMessage>('Message', messageSchema);

