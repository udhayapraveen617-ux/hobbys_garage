import mongoose from 'mongoose';

const inventorySchema = new mongoose.Schema(
  {
    variantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductVariant',
      required: true,
      index: true,
    },
    totalUnits: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    securedUnits: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    version: {
      type: Number,
      default: 1,
    },
  },
  { timestamps: true }
);

inventorySchema.index({ variantId: 1, updatedAt: -1 });

const Inventory = mongoose.model('Inventory', inventorySchema);

export default Inventory;
