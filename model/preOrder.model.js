import mongoose from 'mongoose';

const preOrderSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    campaignId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PreorderCampaign',
      required: true,
      index: true,
    },
    variantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductVariant',
      required: true,
      index: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      default: 1,
    },
    status: {
      type: String,
      enum: ['secured', 'cancelled', 'expired', 'converted_to_order'],
      default: 'secured',
      index: true,
    },
    reservedUntil: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

preOrderSchema.index({ campaignId: 1, userId: 1, variantId: 1, createdAt: -1 });

const PreOrder = mongoose.model('PreOrder', preOrderSchema);

export default PreOrder;
