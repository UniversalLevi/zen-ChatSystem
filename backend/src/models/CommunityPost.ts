import mongoose, { Schema, Document, Types } from 'mongoose';

export interface CommunityPostMedia {
  uploadId: Types.ObjectId;
  type: 'image' | 'video';
  url: string;
  filename: string;
  size: number;
}

export interface ICommunityPost extends Document {
  _id: Types.ObjectId;
  communityId: Types.ObjectId;
  authorId: Types.ObjectId;
  content: string;
  media: CommunityPostMedia[];
  likes: Types.ObjectId[]; // Array of user IDs who liked the post
  isPinned: boolean;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const communityPostSchema = new Schema<ICommunityPost>(
  {
    communityId: {
      type: Schema.Types.ObjectId,
      ref: 'Community',
      required: true,
      index: true,
    },
    authorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    media: [
      {
        uploadId: {
          type: Schema.Types.ObjectId,
          ref: 'Upload',
          required: true,
        },
        type: {
          type: String,
          enum: ['image', 'video'],
          required: true,
        },
        url: {
          type: String,
          required: true,
        },
        filename: {
          type: String,
          required: true,
        },
        size: {
          type: Number,
          required: true,
        },
      },
    ],
    likes: [
      {
        type: Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    isPinned: {
      type: Boolean,
      default: false,
      index: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
communityPostSchema.index({ communityId: 1, createdAt: -1 });
communityPostSchema.index({ communityId: 1, isPinned: -1, createdAt: -1 });
communityPostSchema.index({ authorId: 1, createdAt: -1 });
communityPostSchema.index({ isDeleted: 1 });

export const CommunityPost = mongoose.model<ICommunityPost>('CommunityPost', communityPostSchema);

