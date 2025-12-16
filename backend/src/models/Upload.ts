import mongoose, { Schema, Document, Types } from 'mongoose';

export type UploadType = 'image' | 'video' | 'voice';

export interface IUpload extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  filename: string;
  originalName: string;
  mimetype: string;
  size: number;
  type: UploadType;
  url: string;
  createdAt: Date;
}

const uploadSchema = new Schema<IUpload>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    filename: {
      type: String,
      required: true,
    },
    originalName: {
      type: String,
      required: true,
    },
    mimetype: {
      type: String,
      required: true,
    },
    size: {
      type: Number,
      required: true,
    },
    type: {
      type: String,
      enum: ['image', 'video', 'voice'],
      required: true,
    },
    url: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

// Indexes
uploadSchema.index({ userId: 1, createdAt: -1 });
uploadSchema.index({ type: 1 });

export const Upload = mongoose.model<IUpload>('Upload', uploadSchema);

