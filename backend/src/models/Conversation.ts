import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IConversation extends Document {
  _id: Types.ObjectId;
  participants: [Types.ObjectId, Types.ObjectId]; // Always 2 users
  lastMessage?: Types.ObjectId;
  lastMessageAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const conversationSchema = new Schema<IConversation>(
  {
    participants: {
      type: [Schema.Types.ObjectId],
      ref: 'User',
      required: true,
      validate: {
        validator: (arr: Types.ObjectId[]) => arr.length === 2,
        message: 'Conversation must have exactly 2 participants',
      },
    },
    lastMessage: {
      type: Schema.Types.ObjectId,
      ref: 'DirectMessage',
    },
    lastMessageAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Index for finding conversations by participant
conversationSchema.index({ participants: 1 });
conversationSchema.index({ lastMessageAt: -1 });

// Pre-save hook to ensure participants are sorted for uniqueness
conversationSchema.pre('save', function (next) {
  if (this.isNew && this.participants.length === 2) {
    // Sort participants to ensure consistent ordering
    this.participants.sort((a, b) => a.toString().localeCompare(b.toString()));
  }
  next();
});

export const Conversation = mongoose.model<IConversation>('Conversation', conversationSchema);

