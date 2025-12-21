import mongoose, { Schema, Document, Types } from 'mongoose';

export interface PostMedia {
  uploadId: Types.ObjectId;
  type: 'image' | 'video';
  url: string;
  filename: string;
  size: number;
}

export interface IPost extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  media: PostMedia[];
  caption: string;
  likeCount: number;
  commentCount: number;
  likedBy: Types.ObjectId[];
  commentsDisabled: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const postSchema = new Schema<IPost>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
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
    caption: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    likeCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    commentCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    likedBy: [
      {
        type: Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    commentsDisabled: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
postSchema.index({ userId: 1, createdAt: -1 });
postSchema.index({ createdAt: -1 });
postSchema.index({ deletedAt: 1 });

export const Post = mongoose.model<IPost>('Post', postSchema);

