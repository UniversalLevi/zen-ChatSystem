import mongoose, { Schema, Document, Types } from 'mongoose';

export type AppPlatform = 'android' | 'ios';

export interface IAppUpdate extends Document {
  _id: Types.ObjectId;
  platform: AppPlatform;
  versionCode: number;
  versionName: string;
  apkUrl: string;
  releaseNotes?: string;
  isForceUpdate: boolean;
  createdAt: Date;
}

const appUpdateSchema = new Schema<IAppUpdate>(
  {
    platform: {
      type: String,
      enum: ['android', 'ios'],
      default: 'android',
      required: true,
    },
    versionCode: {
      type: Number,
      required: true,
    },
    versionName: {
      type: String,
      required: true,
      trim: true,
    },
    apkUrl: {
      type: String,
      required: true,
      trim: true,
    },
    releaseNotes: {
      type: String,
      trim: true,
    },
    isForceUpdate: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

// Compound index for efficient latest version queries
appUpdateSchema.index({ platform: 1, versionCode: -1 });

// Unique constraint: versionCode must be unique per platform
appUpdateSchema.index({ platform: 1, versionCode: 1 }, { unique: true });

export const AppUpdate = mongoose.model<IAppUpdate>('AppUpdate', appUpdateSchema);
