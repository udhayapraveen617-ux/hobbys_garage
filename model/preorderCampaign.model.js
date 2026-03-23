import mongoose from 'mongoose';

const preorderCampaignSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    variantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductVariant',
      required: true,
      index: true,
    },
    campaignName: {
      type: String,
      trim: true,
      default: '',
    },
    startsAt: {
      type: Date,
      required: true,
      index: true,
    },
    endsAt: {
      type: Date,
      required: true,
      index: true,
    },
    slotLimit: {
      type: Number,
      required: true,
      min: 1,
    },
    slotsSecured: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    status: {
      type: String,
      enum: ['upcoming', 'live', 'ended'],
      default: 'upcoming',
      index: true,
    },
    version: {
      type: Number,
      default: 1,
    },
  },
  { timestamps: true }
);

preorderCampaignSchema.index({ endsAt: 1, status: 1 });
preorderCampaignSchema.index({ variantId: 1, status: 1, endsAt: 1 });

const PreorderCampaign = mongoose.model('PreorderCampaign', preorderCampaignSchema);

export default PreorderCampaign;
