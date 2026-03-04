import mongoose from 'mongoose';

const pricingHistorySchema = new mongoose.Schema(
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
    originalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    salePrice: {
      type: Number,
      min: 0,
      default: null,
    },
    discountPct: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    effectiveFrom: {
      type: Date,
      default: Date.now,
      index: true,
    },
    effectiveTo: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

pricingHistorySchema.index({ variantId: 1, effectiveFrom: -1 });

const PricingHistory = mongoose.model('PricingHistory', pricingHistorySchema);

export default PricingHistory;
