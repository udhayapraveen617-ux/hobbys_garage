import mongoose from 'mongoose';

const inventorySchema = new mongoose.Schema(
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
      unique: true,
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

inventorySchema.index({ productId: 1, updatedAt: -1 });

const Inventory = mongoose.model('Inventory', inventorySchema);

export default Inventory;
