import { Schema, model, models, type Document, type Model } from 'mongoose';

export interface UserReferralCodeDoc extends Document {
  userId: string;
  referralCode: string;
  createdAt: Date;
}

const UserReferralCodeSchema = new Schema<UserReferralCodeDoc>(
  {
    userId: { type: String, required: true, unique: true, index: true },
    referralCode: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export type SharingMethod = 'Copy Code' | 'Copy Link' | 'WhatsApp' | 'Telegram' | 'Email' | 'Native Share';

export interface InvitationActivityDoc extends Document {
  userId: string;
  activityType: string;
  sharingMethod: SharingMethod;
  createdAt: Date;
}

const InvitationActivitySchema = new Schema<InvitationActivityDoc>(
  {
    userId: { type: String, required: true, index: true },
    activityType: { type: String, required: true, trim: true },
    sharingMethod: {
      type: String,
      enum: ['Copy Code', 'Copy Link', 'WhatsApp', 'Telegram', 'Email', 'Native Share'],
      required: true,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

InvitationActivitySchema.index({ userId: 1, createdAt: -1 });

export const UserReferralCode: Model<UserReferralCodeDoc> =
  (models?.UserReferralCode as Model<UserReferralCodeDoc>) ||
  model<UserReferralCodeDoc>('UserReferralCode', UserReferralCodeSchema);

export const InvitationActivity: Model<InvitationActivityDoc> =
  (models?.InvitationActivity as Model<InvitationActivityDoc>) ||
  model<InvitationActivityDoc>('InvitationActivity', InvitationActivitySchema);
