import mongoose from 'mongoose';

const productVariantSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    scale: {
      type: String,
      required: true,
      trim: true,
    },
    color: {
      type: String,
      required: true,
      trim: true,
    },
    era: {
      type: String,
      enum: ['MODERN', 'VINTAGE', 'MUSCLE', 'RALLY'],
      required: true,
      index: true,
    },
    material: {
      type: String,
      enum: ['Die-cast Metal', 'Resin'],
      default: 'Die-cast Metal',
      
    },
    sku: {
      type: String,
      trim: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

productVariantSchema.index({ productId: 1, scale: 1, color: 1, era: 1 }, { unique: true });
productVariantSchema.index({ scale: 1, color: 1, era: 1 });
productVariantSchema.index({ material: 1 });

const ProductVariant = mongoose.model('ProductVariant', productVariantSchema);

export default ProductVariant;
