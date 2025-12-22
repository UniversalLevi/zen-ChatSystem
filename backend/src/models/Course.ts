import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ICourse extends Document {
  _id: Types.ObjectId;
  communityId: Types.ObjectId;
  title: string;
  description?: string;
  isPublished: boolean;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

const courseSchema = new Schema<ICourse>(
  {
    communityId: {
      type: Schema.Types.ObjectId,
      ref: 'Community',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 200,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 5000,
    },
    isPublished: {
      type: Boolean,
      default: false,
      index: true,
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
courseSchema.index({ communityId: 1, order: 1 });
courseSchema.index({ communityId: 1, isPublished: 1 });

export const Course = mongoose.model<ICourse>('Course', courseSchema);

