import mongoose, { Schema, Document, Types } from 'mongoose';

export type CommunityVisibility = 'public' | 'private';

export interface ICommunity extends Document {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  description?: string;
  coverImage?: string;
  ownerId: Types.ObjectId;
  admins: Types.ObjectId[];
  moderators: Types.ObjectId[];
  visibility: CommunityVisibility;
  rules?: string;
  autoApprove: boolean;
  isPaid: boolean;
  price?: number;
  currency: string;
  createdAt: Date;
  updatedAt: Date;
}

const communitySchema = new Schema<ICommunity>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 100,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: /^[a-z0-9-]+$/,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000,
    },
    coverImage: {
      type: String,
      trim: true,
    },
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    admins: [
      {
        type: Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    moderators: [
      {
        type: Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    visibility: {
      type: String,
      enum: ['public', 'private'],
      default: 'public',
      index: true,
    },
    rules: {
      type: String,
      trim: true,
      maxlength: 5000,
    },
    autoApprove: {
      type: Boolean,
      default: false,
    },
    isPaid: {
      type: Boolean,
      default: false,
    },
    price: {
      type: Number,
      min: 0,
      validate: {
        validator: function(this: ICommunity, value: number | undefined) {
          // Price is required if isPaid is true
          if (this.isPaid) {
            return value !== undefined && value > 0;
          }
          return true;
        },
        message: 'Price is required when community is paid',
      },
    },
    currency: {
      type: String,
      enum: ['INR', 'USD', 'EUR'],
      default: 'INR',
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
communitySchema.index({ slug: 1 }, { unique: true });
communitySchema.index({ visibility: 1 });
communitySchema.index({ ownerId: 1 });
communitySchema.index({ createdAt: -1 });

export const Community = mongoose.model<ICommunity>('Community', communitySchema);

