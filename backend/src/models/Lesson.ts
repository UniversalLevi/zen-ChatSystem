import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ILesson extends Document {
  _id: Types.ObjectId;
  courseId: Types.ObjectId;
  title: string;
  content?: string;
  videoUrl?: string;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

const lessonSchema = new Schema<ILesson>(
  {
    courseId: {
      type: Schema.Types.ObjectId,
      ref: 'Course',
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
    content: {
      type: String,
      trim: true,
      maxlength: 50000, // For long-form content
    },
    videoUrl: {
      type: String,
      trim: true,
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
lessonSchema.index({ courseId: 1, order: 1 });

export const Lesson = mongoose.model<ILesson>('Lesson', lessonSchema);

